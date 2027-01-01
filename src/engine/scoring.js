// Display helpers only. Quiz scoring itself is server-side
// (backend/quizEngine.js) since 2027-01-01 — correct answers no
// longer ship to the browser, so nothing here needs them.

function getPercentage(correct, total) {
  if (total === 0) return 0;
  return Number(((correct / total) * 100).toFixed(2));
}

function getLevel(percent) {
  if (percent < 50) return 'weak';
  if (percent < 80) return 'medium';
  return 'strong';
}

// ONE roadmap rule everywhere (quiz result, dashboard, Python
// analyser): weakest topic first, by exact score; equal scores keep
// assessment order; strong topics (80%+) stay off the roadmap.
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

export { getPercentage, getLevel, generateRoadmap };
