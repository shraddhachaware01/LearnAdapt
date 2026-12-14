import AIInsights from './components/dashboard/AIInsights';
import OverviewCards from './components/dashboard/OverviewCards';
import DashboardHeader from './components/dashboard/DashboardHeader';
import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import learningResources from './engine/resources.js';
import { getSmartRecommendations } from './engine/smartRecommendations.js';
import DashboardLayout from './components/dashboard/DashboardLayout';
import './Dashboard.css';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5001';

const conceptNames = {
  'promise-basics': 'Promise Basics',
  'promise-states': 'Promise States',
  'then-catch': 'Then & Catch',
  'async-await': 'Async / Await',
  'error-handling': 'Error Handling',
};

function getConceptLevel(result = {}) {
  if (typeof result.level === 'string') {
    const level = result.level.toLowerCase();
    if (level.includes('strong')) return 'Strong';
    if (level.includes('develop')) return 'Developing';
    if (level.includes('practice') || level.includes('weak')) {
      return 'Needs Practice';
    }
  }

  const total = Number(result.total);
  const correct = Number(result.correct) || 0;
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  if (percentage >= 80) return 'Strong';
  if (percentage < 50) return 'Needs Practice';
  return 'Developing';
}

function getConceptPercentage(result = {}) {
  if (typeof result.percentage === 'number') {
    return Math.round(result.percentage);
  }

  const total = Number(result.total);
  const correct = Number(result.correct) || 0;

  return total > 0
    ? Math.round((correct / total) * 100)
    : 0;
}

function Dashboard({ results, quizHistory = [] }) {
  const navigate = useNavigate();
const location = useLocation();
useEffect(() => {
  if (location.hash) {
    const sectionId = location.hash.substring(1);

    document.getElementById(sectionId)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }
}, [location.hash]);
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  const [practiceHistory, setPracticeHistory] = useState([]);
  const [practiceLoading, setPracticeLoading] = useState(true);
  const [practiceError, setPracticeError] = useState('');

  // Smart Gap Detector
  const [gapAnalysis, setGapAnalysis] = useState(null);
  const [gapLoading, setGapLoading] = useState(false);
  const [gapError, setGapError] = useState('');
  const [gapRefresh, setGapRefresh] = useState(0);

  // Read the nested response from the Python AI service.
  const practiceGapAnalysis =
    gapAnalysis?.practice_analysis || gapAnalysis;

  const diagnosticBaseline =
    gapAnalysis?.diagnostic_baseline || null;

  // Personalized recommendations
  const smartRecommendationData = getSmartRecommendations({
    weakSkills: practiceGapAnalysis?.weak_skills || [],
    weakGaps: practiceGapAnalysis?.weak_gaps || [],
  });

  // Diagnostic quiz data
  const conceptScores = results?.conceptScores || {};
  const roadmap = results?.roadmap || [];
  const aiAnalysis = results?.aiAnalysis || {};

  // Prepare concept-wise diagnostic results
  const analyzedConcepts = Object.entries(conceptScores).map(
    ([concept, result]) => ({
      id: concept,
      name: conceptNames[concept] || concept,
      result,
      percentage: getConceptPercentage(result),
      level: getConceptLevel(result),
    })
  );

  const strongConcepts = analyzedConcepts.filter(
    (concept) => concept.level === 'Strong'
  );

  const developingConcepts = analyzedConcepts.filter(
    (concept) => concept.level === 'Developing'
  );

  const weakConcepts = analyzedConcepts.filter(
    (concept) => concept.level === 'Needs Practice'
  );

  // AI Insights concept names
  const aiStrongConceptNames =
    Array.isArray(aiAnalysis.strong_concepts) &&
    aiAnalysis.strong_concepts.length > 0
      ? aiAnalysis.strong_concepts.map(
          (concept) => conceptNames[concept] || concept
        )
      : strongConcepts.map((concept) => concept.name);

  const aiDevelopingConceptNames =
    Array.isArray(aiAnalysis.developing_concepts) &&
    aiAnalysis.developing_concepts.length > 0
      ? aiAnalysis.developing_concepts.map(
          (concept) => conceptNames[concept] || concept
        )
      : developingConcepts.map((concept) => concept.name);

  const aiWeakConceptNames =
    Array.isArray(aiAnalysis.weak_concepts) &&
    aiAnalysis.weak_concepts.length > 0
      ? aiAnalysis.weak_concepts.map(
          (concept) => conceptNames[concept] || concept
        )
      : weakConcepts.map((concept) => concept.name);

  // Prepare AI concept analysis
  const conceptAnalysis = Object.fromEntries(
    Object.entries(aiAnalysis.concept_analysis || {}).map(
      ([key, value]) => [
        conceptNames[key] || key,
        value,
      ]
    )
  );

  analyzedConcepts.forEach((concept) => {
    conceptAnalysis[concept.name] =
      conceptAnalysis[concept.name] || {
        percentage: concept.percentage,
        level: concept.level,
      };
  });

  // Fetch practice history from MongoDB
  useEffect(() => {
    let cancelled = false;

    async function fetchPracticeHistory() {
      try {
        setPracticeLoading(true);
        setPracticeError('');

        const token = localStorage.getItem('token');

        if (!token) {
          navigate('/login', { replace: true });
          return;
        }

        const response = await fetch(
          `${API_BASE_URL}/api/practice-results`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error('Could not load practice history.');
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error('Could not load practice history.');
        }

        if (!cancelled) {
          setPracticeHistory(
            Array.isArray(data.data) ? data.data : []
          );
        }
      } catch (error) {
        if (!cancelled) {
          setPracticeError(
            error.message || 'Could not load practice history.'
          );
        }
      } finally {
        if (!cancelled) {
          setPracticeLoading(false);
        }
      }
    }

    fetchPracticeHistory();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  // Ask backend to analyze saved MongoDB records.
  useEffect(() => {
    let cancelled = false;

    async function analyzePracticeGaps() {
      if (practiceHistory.length === 0) {
        setGapAnalysis(null);
        setGapError('');
        setGapLoading(false);
        return;
      }

      try {
        setGapLoading(true);
        setGapError('');

        const token = localStorage.getItem('token');

        if (!token) {
          navigate('/login', { replace: true });
          return;
        }

        const response = await fetch(
          `${API_BASE_URL}/api/analyze-practice-gaps`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({}),
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || 'Could not analyze your practice gaps.'
          );
        }

        if (!cancelled) {
          setGapAnalysis(data.data || null);
        }
      } catch (error) {
        if (!cancelled) {
          setGapError(
            error.message || 'Could not analyze your practice gaps.'
          );
          setGapAnalysis(null);
        }
      } finally {
        if (!cancelled) {
          setGapLoading(false);
        }
      }
    }

    if (!practiceLoading) {
      analyzePracticeGaps();
    }

    return () => {
      cancelled = true;
    };
  }, [practiceHistory, practiceLoading, gapRefresh, navigate]);

  // Calculate practice statistics
  const practiceSummary = practiceHistory.reduce(
    (summary, attempt) => {
      const score = Number(attempt.score);
      const total = Number(attempt.totalQuestions);

      if (
        !Number.isFinite(score) ||
        !Number.isFinite(total) ||
        total <= 0
      ) {
        return summary;
      }

      summary.correct += score;
      summary.total += total;

      const concept = attempt.concept;

      if (concept) {
        if (!summary.concepts[concept]) {
          summary.concepts[concept] = {
            correct: 0,
            total: 0,
          };
        }

        summary.concepts[concept].correct += score;
        summary.concepts[concept].total += total;
      }

      return summary;
    },
    {
      correct: 0,
      total: 0,
      concepts: {},
    }
  );

  const practiceConcepts = Object.values(
    practiceSummary.concepts
  );

  const practiceStrongCount = practiceConcepts.filter(
    (concept) =>
      (concept.correct / concept.total) * 100 >= 80
  ).length;

  const practiceWeakCount = practiceConcepts.filter(
    (concept) =>
      (concept.correct / concept.total) * 100 < 50
  ).length;

  const practiceOverallPercentage =
    practiceSummary.total > 0
      ? Math.round(
          (practiceSummary.correct / practiceSummary.total) * 100
        )
      : null;

  // Learning Overview Cards
  const hasQuizResults = Boolean(results);

  const stats = [
    {
      title: 'Overall Score',
      value:
        hasQuizResults &&
        typeof results.overallPercentage === 'number'
          ? `${results.overallPercentage}%`
          : practiceOverallPercentage !== null
            ? `${practiceOverallPercentage}%`
            : '—',
      description: hasQuizResults
        ? `${results.score ?? 0} of ${results.totalQuestions ?? 0} questions correct`
        : practiceSummary.total > 0
          ? `${practiceSummary.correct} of ${practiceSummary.total} practice questions correct`
          : 'Complete a quiz to see your score',
      icon: '🎯',
    },
    {
      title: 'Strong Concepts',
      value: hasQuizResults
        ? strongConcepts.length
        : practiceStrongCount,
      description: 'Concepts you understand well',
      icon: '💪',
    },
    {
      title: 'Needs Practice',
      value: hasQuizResults
        ? weakConcepts.length
        : practiceWeakCount,
      description: 'Concepts to improve',
      icon: '📚',
    },
    {
      title: 'Quizzes Taken',
      value:
        (Array.isArray(quizHistory) ? quizHistory.length : 0) +
        practiceHistory.length,
      description: 'Diagnostic and practice attempts',
      icon: '📝',
    },
  ];

  // Filter learning resources
  const filteredResources = Object.entries(
    learningResources
  ).filter(
    ([concept]) => !results || roadmap.includes(concept)
  );

  // Navigate to practice page
  const startPractice = (concept) => {
    navigate(
      `/learn/practice?concept=${encodeURIComponent(concept)}`
    );
  };

  return (
    <DashboardLayout>
      <main className="dashboard-page">

        {/* Logout Button */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginBottom: '15px',
          }}
        >
          <button type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>

        <DashboardHeader />

        {/* Learning Overview */}
        <OverviewCards stats={stats} />

        
       {/* AI Learning Insights */}
<section id="ai-insights">
  <AIInsights
    strongConcepts={aiStrongConceptNames}
    developingConcepts={aiDevelopingConceptNames}
    weakConcepts={aiWeakConceptNames}
    conceptAnalysis={conceptAnalysis}
  />
</section>

        {/* Smart Gap Detector */}
        <section
          className="dashboard-panel"
          id="smart-gap-detector"
        >
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">
                AI-POWERED DIAGNOSIS
              </p>
              <h2>🧠 Smart Gap Detector</h2>
            </div>

            <button
              type="button"
              onClick={() => setGapRefresh((prev) => prev + 1)}
              disabled={
                practiceLoading ||
                gapLoading ||
                practiceHistory.length === 0
              }
              style={{
                padding: '10px 18px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                background: '#6c5ce7',
                color: 'white',
                fontWeight: '600',
              }}
            >
              {gapLoading ? 'Analyzing...' : '🔍 Analyze My Gaps'}
            </button>
          </div>

          <p className="dashboard-subtitle">
            Discover whether you need more conceptual understanding,
            logical reasoning, or practical application based on
            your practice answers.
          </p>

          {practiceLoading || gapLoading ? (
            <p className="dashboard-empty-message">
              Analyzing your practice performance...
            </p>
          ) : gapError ? (
            <p className="dashboard-empty-message">
              {gapError}
            </p>
          ) : !gapAnalysis ? (
            <p className="dashboard-empty-message">
              Complete a new practice quiz to generate your Smart
              Gap Detector analysis.
            </p>
          ) : (practiceGapAnalysis?.total_questions_analyzed ?? 0) === 0 ? (
            <p className="dashboard-empty-message">
              Complete practice questions to generate your gap analysis.
            </p>
          ) : (
            <>
              {diagnosticBaseline && (
                <article className="dashboard-resource-card">
                  <h3>Diagnostic Quiz Baseline</h3>
                  <p className="dashboard-subtitle">
                    Baseline score:{' '}
                    {diagnosticBaseline.percentage ??
                      diagnosticBaseline.overall_score ??
                      0}%
                  </p>
                  <p className="dashboard-subtitle">
                    This score is kept separate from your practice performance.
                  </p>
                </article>
              )}

              <div className="dashboard-resources">
                <article className="dashboard-resource-card">
                  <h3>Practice Overall Accuracy</h3>
                  <p className="dashboard-subtitle">
                    {practiceGapAnalysis?.overall_accuracy ?? 0}%
                  </p>
                </article>

                <article className="dashboard-resource-card">
                  <h3>Questions Analyzed</h3>
                  <p className="dashboard-subtitle">
                    {practiceGapAnalysis?.total_questions_analyzed ?? 0}
                  </p>
                </article>

                <article className="dashboard-resource-card">
                  <h3>Average Answer Time</h3>
                  <p className="dashboard-subtitle">
                    {Number(
                      practiceGapAnalysis?.average_answer_time_seconds || 0
                    ).toFixed(1)} seconds
                  </p>
                </article>
              </div>

              <div className="dashboard-resources">
                {Object.entries(
                  practiceGapAnalysis?.gap_analysis || {}
                ).map(([gapType, details]) => (
                  <article
                    className="dashboard-resource-card"
                    key={gapType}
                  >
                    <h3>
                      {gapType.charAt(0).toUpperCase() +
                        gapType.slice(1)} Gap
                    </h3>
                    <p className="dashboard-subtitle">
                      Accuracy: {details.accuracy ?? 0}%
                    </p>
                    <p className="dashboard-subtitle">
                      Status: {details.status || 'Not classified'}
                    </p>
                    {details.average_time_seconds !== undefined && (
                      <p className="dashboard-subtitle">
                        Average time:{' '}
                        {Number(details.average_time_seconds).toFixed(1)} seconds
                      </p>
                    )}
                  </article>
                ))}
              </div>

              {Array.isArray(practiceGapAnalysis?.weak_gaps) &&
                practiceGapAnalysis.weak_gaps.length > 0 && (
                  <div>
                    <h3>Areas That Need Improvement</h3>
                    <ul className="dashboard-roadmap-list">
                      {practiceGapAnalysis.weak_gaps.map((gap, index) => (
                        <li key={`${String(gap)}-${index}`}>
                          <div>
                            <strong>
                              {typeof gap === 'string'
                                ? gap
                                : gap.gap_type ||
                                  gap.gapType ||
                                  gap.type ||
                                  'Learning gap'}
                            </strong>
                            {typeof gap === 'object' &&
                              gap.recommendation && (
                                <p className="dashboard-concept-detail">
                                  {gap.recommendation}
                                </p>
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {Array.isArray(practiceGapAnalysis?.weak_skills) &&
                practiceGapAnalysis.weak_skills.length > 0 && (
                  <div>
                    <h3>Skills to Practice</h3>
                    <ul className="dashboard-roadmap-list">
                      {practiceGapAnalysis.weak_skills.map((skill, index) => (
                        <li key={`${String(skill)}-${index}`}>
                          <div>
                            <strong>
                              {typeof skill === 'string'
                                ? skill
                                : skill.skill ||
                                  skill.name ||
                                  'Skill to improve'}
                            </strong>
                            {typeof skill === 'object' &&
                              skill.accuracy !== undefined && (
                                <p className="dashboard-concept-detail">
                                  Accuracy: {skill.accuracy}%
                                </p>
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {Array.isArray(practiceGapAnalysis?.recommendations) &&
                practiceGapAnalysis.recommendations.length > 0 && (
                  <div>
                    <h3>Personalized Recommendations</h3>
                    <ul className="dashboard-roadmap-list">
                      {practiceGapAnalysis.recommendations.map(
                        (recommendation, index) => (
                          <li key={index}>
                            <div>
                              {typeof recommendation === 'string'
                                ? recommendation
                                : recommendation.message ||
                                  recommendation.recommendation ||
                                  recommendation.title ||
                                  JSON.stringify(recommendation)}
                            </div>
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}

              {/* Smart Learning Recommendations */}
              <div className="smart-learning-recommendations">
                <h3>🎯 Your Smart Learning Recommendations</h3>

                {smartRecommendationData.guidance.map((item) => (
                  <article
                    key={item.gapType}
                    className="dashboard-resource-card"
                  >
                    <h4>{item.label}</h4>
                    <p className="dashboard-subtitle">
                      {item.description}
                    </p>
                  </article>
                ))}

                {smartRecommendationData.recommendations.length > 0 ? (
                  <div className="dashboard-resources">
                    {smartRecommendationData.recommendations.map((item) => (
                      <article
                        className="dashboard-resource-card"
                        key={item.skill}
                      >
                        <h4>{item.title}</h4>
                        <p className="dashboard-subtitle">
                          {item.explanation}
                        </p>

                        <h4>📖 Recommended Notes</h4>
                        {item.notes.map((note) => (
                          <button
                            type="button"
                            key={note.slug}
                            onClick={() => navigate(note.route)}
                          >
                            Read {note.title} →
                          </button>
                        ))}

                        <h4>🎥 Recommended Video</h4>
                        {item.videos.map((video) => (
                          <button
                            type="button"
                            key={video.id}
                            onClick={() => navigate(video.route)}
                          >
                            Watch {video.title} →
                          </button>
                        ))}

                        <h4>✍️ Practice</h4>
                        <button
                          type="button"
                          onClick={() => navigate(item.practiceRoute)}
                        >
                          Practice This Skill →
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="dashboard-empty-message">
                    Complete more practice questions to receive
                    skill-specific learning recommendations.
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        {/* Learning Progress */}
        <section className="dashboard-panel" id="progress">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">YOUR PERFORMANCE</p>
              <h2>JavaScript Learning Progress</h2>
            </div>
            <span className="dashboard-heading-icon">📈</span>
          </div>

          <p className="dashboard-subtitle">
            {results
              ? 'Your performance across assessed concepts.'
              : 'Your concept-wise progress will appear after the quiz.'}
          </p>

          {analyzedConcepts.map((concept) => {
            const levelClass =
              concept.level === 'Strong'
                ? 'strong'
                : concept.level === 'Developing'
                  ? 'medium'
                  : 'weak';

            return (
              <div className="dashboard-concept" key={concept.id}>
                <div className="dashboard-progress-header">
                  <strong>{concept.name}</strong>
                  <span className={`dashboard-level ${levelClass}`}>
                    {concept.level}
                  </span>
                </div>

                <div className="dashboard-progress-track">
                  <div
                    className={`dashboard-progress-fill ${levelClass}`}
                    style={{
                      width: `${concept.percentage}%`,
                    }}
                  />
                </div>

                <p className="dashboard-concept-detail">
                  {concept.result.correct} of {concept.result.total} correct
                  {' · '}
                  {concept.percentage}%
                </p>
              </div>
            );
          })}
        </section>

        {/* Personalized Learning Roadmap */}
        <section className="dashboard-panel" id="roadmap">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">YOUR NEXT STEPS</p>
              <h2>Your Personalized Learning Roadmap</h2>
            </div>
          </div>

          {!results ? (
            <p className="dashboard-subtitle">
              Complete the JavaScript quiz to receive personalized
              learning recommendations.
            </p>
          ) : roadmap.length > 0 ? (
            <>
              <p className="dashboard-subtitle">
                Follow these concepts in the recommended learning order:
              </p>

              <ol className="dashboard-roadmap-list">
                {roadmap.map((concept, index) => {
                  const conceptResult = conceptScores[concept];

                  const level = conceptResult
                    ? getConceptLevel(conceptResult)
                    : 'Developing';

                  return (
                    <li key={concept}>
                      <span className="dashboard-roadmap-number">
                        {index + 1}
                      </span>

                      <div>
                        <strong>
                          {conceptNames[concept] || concept}
                        </strong>
                        <p className="dashboard-concept-detail">
                          Priority: {level}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => startPractice(concept)}
                      >
                        Practice
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p className="dashboard-subtitle">
              Excellent work! All assessed concepts are strong.
              Keep practicing to maintain your progress.
            </p>
          )}
        </section>

        {/* Recommended Learning Resources */}
        <section className="dashboard-panel" id="practice-section">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">KEEP LEARNING</p>
              <h2>📚 Recommended Learning Resources</h2>
            </div>
          </div>

          <p className="dashboard-subtitle">
            {results
              ? 'Resources selected for your personalized learning roadmap.'
              : 'Complete the quiz to receive resources tailored to your needs.'}
          </p>

          {!results ? (
            <p className="dashboard-empty-message">
              Your learning resources will be personalized after your quiz.
            </p>
          ) : filteredResources.length > 0 ? (
            <div className="dashboard-resources">
              {filteredResources.map(([concept, resources]) => (
                <article
                  className="dashboard-resource-card"
                  key={concept}
                >
                  <h3>{conceptNames[concept] || concept}</h3>

                  {resources.map((resource) => (
                    <a
                      className="dashboard-resource-link"
                      key={resource.url}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{resource.title}</span>
                      <span aria-hidden="true">↗</span>
                      <small>{resource.type}</small>
                    </a>
                  ))}
                </article>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty-message">
              🎉 All concepts are strong! Revisit any concept to keep practicing.
            </p>
          )}
        </section>

        {/* Practice Section */}
        <section className="dashboard-panel">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">TEST YOUR KNOWLEDGE</p>
              <h2>Practice JavaScript Concepts</h2>
            </div>
            <span className="dashboard-heading-icon">✍️</span>
          </div>

          <p className="dashboard-subtitle">
            Choose any concept and practice what you have learned.
          </p>

          <div className="dashboard-resources">
            {Object.entries(conceptNames).map(([concept, name]) => (
              <article
                className="dashboard-resource-card"
                key={concept}
              >
                <h3>{name}</h3>
                <p className="dashboard-subtitle">
                  Test your understanding with practice questions.
                </p>
               

<button
  type="button"
  className="practice-start-button"
  style={{
    backgroundColor: "#604df5",
    color: "#ffffff",
    border: "1px solid #604df5",
    borderRadius: "10px",
    padding: "11px 18px",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  }}
  onClick={() => startPractice(concept)}
>
  Start Practice →
</button>


              </article>
            ))}
          </div>
        </section>

        {/* Practice History */}
        <section className="dashboard-panel">
          <div className="dashboard-section-heading">
            <div>
              <p className="dashboard-eyebrow">YOUR ACTIVITY</p>
              <h2>📊 Practice History</h2>
            </div>
          </div>

          <p className="dashboard-subtitle">
            Review your previous practice attempts and track your progress.
          </p>

          {practiceLoading ? (
            <p className="dashboard-empty-message">
              Loading your practice history...
            </p>
          ) : practiceError ? (
            <p className="dashboard-empty-message">
              {practiceError}
            </p>
          ) : practiceHistory.length === 0 ? (
            <p className="dashboard-empty-message">
              No practice attempts yet. Complete a practice quiz to see
              your results here.
            </p>
          ) : (
            <div className="dashboard-resources">
              {practiceHistory.map((attempt) => (
                <article
                  className="dashboard-resource-card"
                  key={attempt._id}
                >
                  <h3>
                    {conceptNames[attempt.concept] || attempt.concept}
                  </h3>

                  <p className="dashboard-subtitle">
                    Score: {attempt.score} / {attempt.totalQuestions}
                  </p>

               <div className="dashboard-progress-track">
  <div
    className="dashboard-progress-fill"
    style={{
      width: `${
        Number(attempt.totalQuestions) > 0
          ? Math.min(
              100,
              Math.max(
                0,
                (Number(attempt.score) /
                  Number(attempt.totalQuestions)) * 100
              )
            )
          : 0
      }%`,
    }}
  />
</div>

                  <p className="dashboard-subtitle">
                    Result: {attempt.percentage}%
                  </p>

                  <small>
                    Attempted:{' '}
                    {new Date(attempt.createdAt).toLocaleString()}
                  </small>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <span>LearnAdapt AI</span>
          <span>
            Learn smarter. Grow at your own pace. 💜
          </span>
        </footer>
      </main>
    </DashboardLayout>
  );
}

export default Dashboard;