// Option shuffling for the diagnostic quiz.
//
// Why: the question bank listed the correct answer first in 11 of 15
// questions, so always picking "A" scored 73.33% without knowing
// anything. Shuffling the options once per attempt makes the correct
// position random, so a fixed-letter strategy scores ~25% (chance).
//
// Scoring compares the selected option's text with correctAnswer, so
// shuffling only reorders the options array — the correct answer text
// is unchanged and stays correct wherever it lands.

// Small seeded RNG (mulberry32) so tests can be deterministic.
// Production code uses Math.random by default.
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fisher-Yates shuffle. Returns a new array; input is not mutated.
export function shuffleArray(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function shuffleQuestionOptions(question, random = Math.random) {
  return { ...question, options: shuffleArray(question.options, random) };
}

export function shuffleQuestionsOptions(questions, random = Math.random) {
  return questions.map((question) =>
    shuffleQuestionOptions(question, random)
  );
}

// Draw a diagnostic set from the question bank: `perConcept` questions
// from each concept, chosen at random, with options shuffled. Concepts
// keep bank order; which questions appear can differ on retake.
export function drawDiagnosticQuestions(
  questions,
  perConcept = 3,
  random = Math.random
) {
  const byConcept = new Map();
  for (const question of questions) {
    if (!byConcept.has(question.concept)) byConcept.set(question.concept, []);
    byConcept.get(question.concept).push(question);
  }
  const drawn = [];
  for (const bank of byConcept.values()) {
    drawn.push(...shuffleArray(bank, random).slice(0, perConcept));
  }
  return shuffleQuestionsOptions(drawn, random);
}
