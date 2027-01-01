// Server-side diagnostic quiz engine: draw, strip answers, score.
//
// Why server-side: when the bank shipped in the frontend bundle,
// anyone could read every correct answer from the page source and
// the server saved whatever score the browser claimed. Now the
// browser only ever receives question text + shuffled options, and
// scoring/saving happens here from the submitted option texts.
//
// Honest limit: instant per-question feedback (checkAnswer) reveals
// the correct answer after a student answers that question — that is
// the learning feature working as intended. What it no longer allows
// is reading all answers before attempting, or faking a saved score.

const { questions: bank } = require('./quizBank');

// Seeded RNG (mulberry32) so tests are deterministic; production
// uses Math.random.
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArray(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Draw perConcept questions from each concept, options shuffled.
// Concepts keep bank order; retakes can draw different questions.
function drawDiagnostic(perConcept = 3, random = Math.random, questions = bank) {
  const byConcept = new Map();
  for (const question of questions) {
    if (!byConcept.has(question.concept)) byConcept.set(question.concept, []);
    byConcept.get(question.concept).push(question);
  }
  const drawn = [];
  for (const conceptBank of byConcept.values()) {
    drawn.push(...shuffleArray(conceptBank, random).slice(0, perConcept));
  }
  return drawn.map((question) => ({
    ...question,
    options: shuffleArray(question.options, random),
  }));
}

// The ONLY shape the browser may see before answering: no
// correctAnswer, no explanation, no difficulty/gap metadata.
function toPublicQuestion(question) {
  return {
    id: question.id,
    question: question.question,
    options: question.options,
    concept: question.concept,
  };
}

function findQuestion(questionId, questions = bank) {
  return questions.find((q) => q.id === questionId) || null;
}

// Instant feedback for one answered question.
function checkAnswer(questionId, selectedAnswer, questions = bank) {
  const question = findQuestion(questionId, questions);
  if (!question) return null;
  if (!question.options.includes(selectedAnswer)) return null;
  return {
    questionId: question.id,
    concept: question.concept,
    correct: selectedAnswer === question.correctAnswer,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation || null,
  };
}

function getPercentage(correct, total) {
  if (total === 0) return 0;
  return Number(((correct / total) * 100).toFixed(2));
}

function getLevel(percent) {
  if (percent < 50) return 'weak';
  if (percent < 80) return 'medium';
  return 'strong';
}

// One roadmap rule everywhere: weakest first by exact fraction,
// equal scores keep assessment order, strong (80%+) off the roadmap.
function generateRoadmap(conceptScores) {
  return Object.keys(conceptScores)
    .map((concept, index) => ({
      concept,
      index,
      fraction:
        conceptScores[concept].total === 0
          ? 1
          : conceptScores[concept].correct / conceptScores[concept].total,
    }))
    .filter(({ fraction }) => fraction < 0.8)
    .sort((a, b) => a.fraction - b.fraction || a.index - b.index)
    .map(({ concept }) => concept);
}

// Score a full submission. answers: [{ questionId, selectedAnswer }]
// Returns null on any invalid input (unknown/duplicate id, option not
// in the question, wrong count) so the route can answer 400 instead
// of saving a partial or fabricated result.
function scoreAttempt(answers, questions = bank) {
  if (!Array.isArray(answers) || answers.length === 0) return null;
  const seen = new Set();
  const feedback = [];
  const conceptScores = {};

  for (const answer of answers) {
    if (
      !answer ||
      !Number.isInteger(answer.questionId) ||
      typeof answer.selectedAnswer !== 'string' ||
      seen.has(answer.questionId)
    ) {
      return null;
    }
    seen.add(answer.questionId);
    const question = findQuestion(answer.questionId, questions);
    if (!question || !question.options.includes(answer.selectedAnswer)) {
      return null;
    }
    const correct = answer.selectedAnswer === question.correctAnswer;
    feedback.push({
      questionId: question.id,
      concept: question.concept,
      selectedAnswer: answer.selectedAnswer,
      correctAnswer: question.correctAnswer,
      correct,
      explanation: question.explanation || null,
    });
    if (!conceptScores[question.concept]) {
      conceptScores[question.concept] = { correct: 0, total: 0 };
    }
    conceptScores[question.concept].total += 1;
    if (correct) conceptScores[question.concept].correct += 1;
  }

  const score = feedback.filter((item) => item.correct).length;
  const totalQuestions = feedback.length;
  const percentage = getPercentage(score, totalQuestions);
  const level = getLevel(percentage);
  const conceptPercentages = Object.fromEntries(
    Object.entries(conceptScores).map(([concept, data]) => [
      concept,
      getPercentage(data.correct, data.total),
    ])
  );

  return {
    score,
    totalQuestions,
    percentage,
    learningLevel: level.charAt(0).toUpperCase() + level.slice(1),
    conceptScores,
    conceptPercentages,
    weakConcepts: Object.entries(conceptScores)
      .filter(
        ([, data]) =>
          getLevel(getPercentage(data.correct, data.total)) === 'weak'
      )
      .map(([concept]) => concept),
    roadmap: generateRoadmap(conceptScores),
    feedback,
  };
}

module.exports = {
  createSeededRandom,
  shuffleArray,
  drawDiagnostic,
  toPublicQuestion,
  checkAnswer,
  scoreAttempt,
  generateRoadmap,
  getPercentage,
  getLevel,
};
