import { useState, useEffect, useRef, useCallback } from 'react';
import { getPercentage, getLevel } from './engine/scoring.js';
import './Quiz.css';

// Server-side diagnostic quiz (2027-01-01): the question bank and
// correct answers live only on the backend. This page fetches
// questions without answers, asks the server to check each answered
// question for instant feedback, and the final score/roadmap is
// computed and saved by the server from the submitted options.

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5001';

const DIAGNOSTIC_URL = `${API_BASE_URL}/api/quiz/diagnostic`;
const AI_API_URL = `${API_BASE_URL}/api/analyze-performance`;
const QUIZ_RESULTS_URL = `${API_BASE_URL}/api/quiz-results`;

const conceptNames = {
  'promise-basics': 'Promise Basics',
  'promise-states': 'Promise States',
  'then-catch': 'Then & Catch',
  'async-await': 'Async / Await',
  'error-handling': 'Error Handling',
};

function authHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function Quiz({ onQuizComplete }) {
  const [questions, setQuestions] = useState([]);
  const [loadState, setLoadState] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [checking, setChecking] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState(null);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [saveError, setSaveError] = useState('');
  const processingRef = useRef(false);

  const loadQuestions = useCallback(async () => {
    setLoadState('loading');
    setLoadError('');
    try {
      const response = await fetch(DIAGNOSTIC_URL, {
        headers: authHeaders(),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !Array.isArray(data.questions)) {
        throw new Error(data.message || 'Could not load the quiz.');
      }
      setQuestions(data.questions);
      setCurrentQuestion(0);
      setSelectedAnswer('');
      setFeedback(null);
      setAnswers([]);
      setCorrectCount(0);
      setResult(null);
      setSaveStatus('idle');
      setSaveError('');
      processingRef.current = false;
      setLoadState('ready');
    } catch (error) {
      setLoadError(
        error.message || 'Could not connect to the backend. Please retry.'
      );
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const question = questions[currentQuestion];
  const isLast = currentQuestion === questions.length - 1;

  async function handleAnswer(option) {
    if (selectedAnswer !== '' || checking || !question) return;
    setSelectedAnswer(option);
    setChecking(true);
    try {
      const response = await fetch(`${DIAGNOSTIC_URL}/check`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          questionId: question.id,
          selectedAnswer: option,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not check your answer.');
      }
      setFeedback(data.feedback);
      if (data.feedback.correct) {
        setCorrectCount((previous) => previous + 1);
      }
      setAnswers((previous) => [
        ...previous,
        { questionId: question.id, selectedAnswer: option },
      ]);
    } catch (error) {
      // Let the student retry this question instead of losing the attempt.
      setSelectedAnswer('');
      setFeedback({ error: error.message || 'Could not check your answer.' });
    } finally {
      setChecking(false);
    }
  }

  async function submitQuiz(finalAnswers) {
    if (processingRef.current) return;
    processingRef.current = true;
    setSaveStatus('saving');
    setSaveError('');
    try {
      const response = await fetch(`${DIAGNOSTIC_URL}/submit`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ answers: finalAnswers }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.data) {
        throw new Error(data.message || 'Could not score your quiz.');
      }
      const scored = data.data;
      setResult(scored);
      setSaveStatus('saved');
      await processAiAnalysis(scored);
    } catch (error) {
      setSaveStatus('error');
      setSaveError(error.message || 'Could not connect to the backend.');
      processingRef.current = false;
    }
  }

  async function processAiAnalysis(scored) {
    const fallback = () =>
      onQuizComplete?.({
        score: scored.score,
        totalQuestions: scored.totalQuestions,
        overallPercentage: scored.percentage,
        conceptScores: scored.conceptScores,
        strongConcepts: Object.values(scored.conceptScores).filter(
          (r) => getLevel(getPercentage(r.correct, r.total)) === 'strong'
        ).length,
        weakConcepts: scored.weakConcepts.length,
        roadmap: scored.roadmap,
      });

    try {
      const conceptScoresForAI = Object.fromEntries(
        Object.entries(scored.conceptScores).map(([concept, data]) => [
          conceptNames[concept],
          { correct: data.correct, total: data.total },
        ])
      );
      const response = await fetch(AI_API_URL, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ concept_scores: conceptScoresForAI }),
      });
      const aiResult = await response.json();
      if (!response.ok || !aiResult.success || !aiResult.data) {
        throw new Error(aiResult.message || 'AI analysis request failed.');
      }
      const aiData = aiResult.data;

      try {
        await fetch(`${QUIZ_RESULTS_URL}/${scored.savedId}/ai-analysis`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ aiAnalysis: aiData }),
        });
      } catch {
        // Analysis shown to the student even if saving it failed.
      }

      const conceptIdsByName = Object.fromEntries(
        Object.entries(conceptNames).map(([id, name]) => [name, id])
      );
      const updatedConceptScores = Object.fromEntries(
        Object.entries(aiData.concept_analysis)
          .map(([name, data]) => [
            conceptIdsByName[name],
            { correct: data.correct, total: data.total },
          ])
          .filter(([concept]) => Boolean(concept))
      );
      const updatedRoadmap = aiData.roadmap
        .map((name) => conceptIdsByName[name])
        .filter(Boolean);

      onQuizComplete?.({
        score: scored.score,
        totalQuestions: scored.totalQuestions,
        overallPercentage: scored.percentage,
        conceptScores: updatedConceptScores,
        strongConcepts: aiData.strong_concepts.length,
        weakConcepts: aiData.weak_concepts.length,
        roadmap: updatedRoadmap,
      });
    } catch {
      fallback();
    }
  }

  function handleNextQuestion() {
    if (!selectedAnswer || checking) return;
    if (!isLast) {
      setCurrentQuestion((previous) => previous + 1);
      setSelectedAnswer('');
      setFeedback(null);
    } else {
      submitQuiz(answers);
    }
  }

  return (
    <main className="quiz-page">
      <header className="quiz-navbar">
        <a className="quiz-brand" href="/">
          <span className="quiz-brand-icon">L</span>
          <span>
            LearnAdapt <span className="quiz-brand-ai">AI</span>
          </span>
        </a>
        <nav className="quiz-nav-links">
          <a href="/">Home</a>
          <a href="/dashboard">Dashboard</a>
        </nav>
      </header>

      {loadState === 'loading' && (
        <section className="quiz-card">
          <h1>Knowledge Check</h1>
          <p className="quiz-description">
            Loading your questions… (the free backend can take a while to
            wake up)
          </p>
        </section>
      )}

      {loadState === 'error' && (
        <section className="quiz-card">
          <h1>Knowledge Check</h1>
          <p className="quiz-description">{loadError}</p>
          <button
            type="button"
            className="quiz-primary-button"
            onClick={loadQuestions}
          >
            Try again
          </button>
        </section>
      )}

      {loadState === 'ready' && !result && question && (
        <section className="quiz-card">
          <div className="quiz-heading-block">
            <span className="quiz-eyebrow">LEARNADAPT AI · JAVASCRIPT</span>
            <h1>Knowledge Check</h1>
            <p className="quiz-description">
              Understand your strengths and discover what to learn next.
            </p>
          </div>

          <div className="quiz-progress-info">
            <span>
              Question {currentQuestion + 1} of {questions.length}
            </span>
            <span className="quiz-score-badge">Score: {correctCount}</span>
          </div>

          <div
            className="quiz-progress-track"
            role="progressbar"
            aria-valuenow={currentQuestion + 1}
            aria-valuemin={1}
            aria-valuemax={questions.length}
            aria-label="Quiz progress"
          >
            <div
              className="quiz-progress-fill"
              style={{
                width: `${((currentQuestion + 1) / questions.length) * 100}%`,
              }}
            />
          </div>

          <h2 className="quiz-question">{question.question}</h2>

          <div className="quiz-options">
            {question.options.map((option, index) => {
              const isSelected = selectedAnswer === option;
              let optionClass = 'quiz-option';
              if (feedback && !feedback.error && isSelected) {
                optionClass += feedback.correct
                  ? ' quiz-option-correct'
                  : ' quiz-option-wrong';
              }
              return (
                <button
                  key={index}
                  type="button"
                  className={optionClass}
                  onClick={() => handleAnswer(option)}
                  disabled={selectedAnswer !== '' || checking}
                >
                  <span className="quiz-option-letter">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="quiz-option-text">{option}</span>
                  {feedback && !feedback.error && isSelected && (
                    <span className="quiz-option-indicator">
                      {feedback.correct ? '✓' : '×'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {checking && (
            <div className="quiz-feedback" role="status">
              Checking your answer…
            </div>
          )}

          {feedback && !feedback.error && (
            <div
              className={`quiz-feedback ${
                feedback.correct
                  ? 'quiz-feedback-correct'
                  : 'quiz-feedback-wrong'
              }`}
              role="status"
            >
              {feedback.correct
                ? '✓ Correct answer! Great job.'
                : 'Not quite. Review this concept as you continue.'}
              {feedback.explanation && <p>{feedback.explanation}</p>}
            </div>
          )}

          {feedback?.error && (
            <div className="quiz-feedback quiz-feedback-wrong" role="status">
              {feedback.error} Please pick an option again.
            </div>
          )}

          <button
            type="button"
            className="quiz-primary-button"
            disabled={selectedAnswer === '' || checking}
            onClick={handleNextQuestion}
          >
            {isLast ? 'Finish quiz' : 'Next question →'}
          </button>

          {saveStatus === 'saving' && (
            <p className="quiz-description">
              Scoring and saving your result on the server…
            </p>
          )}
          {saveStatus === 'error' && (
            <div>
              <p>{saveError}</p>
              <button
                type="button"
                className="quiz-primary-button"
                onClick={() => submitQuiz(answers)}
              >
                Try saving again
              </button>
            </div>
          )}
        </section>
      )}

      {result && (
        <section className="quiz-results">
          <div className="quiz-results-hero">
            <span className="quiz-eyebrow">YOUR LEARNING REPORT</span>
            <h1>Quiz completed!</h1>
            <p className="quiz-description">
              Every result helps us personalize your learning journey.
            </p>
            <div className="quiz-score-circle">
              <strong>{result.percentage}%</strong>
              <span>Overall score</span>
            </div>
            <p className="quiz-score-summary">
              You answered {result.score} out of {result.totalQuestions}{' '}
              questions correctly.
            </p>
            <div className="quiz-save-status" role="status" aria-live="polite">
              {saveStatus === 'saved' && (
                <p>✓ Your quiz result has been saved successfully!</p>
              )}
            </div>
          </div>

          <div className="quiz-result-card">
            <h2>Concept-wise performance</h2>
            <p className="quiz-description">
              See which JavaScript concepts you understand and which need
              more practice.
            </p>
            {Object.entries(result.conceptScores).map(([concept, data]) => {
              const percentage = getPercentage(data.correct, data.total);
              const level = getLevel(percentage);
              return (
                <div className="quiz-concept" key={concept}>
                  <div className="quiz-concept-header">
                    <strong>{conceptNames[concept] || concept}</strong>
                    <span className={`quiz-level quiz-level-${level}`}>
                      {level.charAt(0).toUpperCase() + level.slice(1)}
                    </span>
                  </div>
                  <div className="quiz-concept-details">
                    <span>
                      {data.correct} of {data.total} correct
                    </span>
                    <span>{percentage}%</span>
                  </div>
                  <div className="quiz-progress-track">
                    <div
                      className={`quiz-progress-fill quiz-fill-${level}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="quiz-result-card">
            <h2>Your personalized roadmap</h2>
            <p className="quiz-description">
              Weakest topic first — the same order your dashboard shows.
            </p>
            {result.roadmap.length > 0 ? (
              <ol className="quiz-roadmap">
                {result.roadmap.map((concept, index) => (
                  <li key={concept} className="quiz-roadmap-item">
                    <span className="quiz-roadmap-number">{index + 1}</span>
                    <span>{conceptNames[concept] || concept}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="quiz-success-message">
                Excellent work! All assessed concepts are strong.
              </p>
            )}
          </div>

          <button
            type="button"
            className="quiz-primary-button quiz-retake-button"
            onClick={loadQuestions}
          >
            Retake quiz ↻
          </button>
          <a className="quiz-dashboard-link" href="/dashboard">
            Explore your dashboard →
          </a>
        </section>
      )}

      <footer className="quiz-footer">
        LearnAdapt AI · Learn Smarter. Learn Your Way.
      </footer>
    </main>
  );
}

export default Quiz;
