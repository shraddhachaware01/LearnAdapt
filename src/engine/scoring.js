function checkAnswer(question, userAnswer) {
  return question.correctAnswer === userAnswer;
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

function calculateScores(questions, userAnswers) {
  const scores = {};

  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    const concept = question.concept;

    if (!scores[concept]) {
      scores[concept] = { correct: 0, total: 0 };
    }

    scores[concept].total++;

    if (checkAnswer(question, userAnswers[i])) {
      scores[concept].correct++;
    }
  }

  return scores;
}

function getWeakConcepts(scores) {
  const weakConcepts = [];

  for (const concept in scores) {
    const { correct, total } = scores[concept];
    const percentage = getPercentage(correct, total);

    if (getLevel(percentage) === 'weak') {
      weakConcepts.push(concept);
    }
  }

  return weakConcepts;
}

// ONE roadmap rule everywhere (quiz result, dashboard, Python
// analyser): weakest topic first, by exact score; equal scores keep
// assessment order; strong topics (80%+) stay off the roadmap.
// Prerequisite order is shown as learning guidance in the notes, not
// used to reorder the roadmap — previously the quiz page and the
// dashboard could disagree.
function generateRoadmap(scores) {
  return Object.keys(scores)
    .map((concept, index) => ({
      concept,
      index,
      fraction:
        scores[concept].total === 0
          ? 1
          : scores[concept].correct / scores[concept].total,
    }))
    .filter(({ fraction }) => fraction < 0.8)
    .sort((a, b) => a.fraction - b.fraction || a.index - b.index)
    .map(({ concept }) => concept);
}

export {
  calculateScores,
  getPercentage,
  getLevel,
  getWeakConcepts,
  generateRoadmap,
};
