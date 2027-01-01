// Server-side quiz guard tests. Run from backend/: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { questions: bank } = require('../quizBank');
const {
  createSeededRandom,
  drawDiagnostic,
  toPublicQuestion,
  checkAnswer,
  scoreAttempt,
} = require('../quizEngine');

test('bank: 30 questions, 6 per concept, no duplicates, answers valid', () => {
  assert.equal(bank.length, 30);
  const texts = bank.map((q) => q.question.trim().toLowerCase());
  assert.equal(new Set(texts).size, texts.length);
  const counts = {};
  for (const q of bank) {
    counts[q.concept] = (counts[q.concept] || 0) + 1;
    assert.equal(q.options.length, 4, `question ${q.id}`);
    assert.equal(new Set(q.options).size, 4, `question ${q.id}`);
    assert.ok(q.options.includes(q.correctAnswer), `question ${q.id}`);
  }
  assert.deepEqual(Object.values(counts).sort(), [6, 6, 6, 6, 6]);
});

test('draw: 15 questions, 3 per concept, no repeats, retake can differ', () => {
  const drawn = drawDiagnostic(3, createSeededRandom(99));
  assert.equal(drawn.length, 15);
  assert.equal(new Set(drawn.map((q) => q.id)).size, 15);
  const counts = {};
  for (const q of drawn) counts[q.concept] = (counts[q.concept] || 0) + 1;
  assert.deepEqual(Object.values(counts).sort(), [3, 3, 3, 3, 3]);
  const other = drawDiagnostic(3, createSeededRandom(2));
  assert.notDeepEqual(
    drawn.map((q) => q.id).sort((a, b) => a - b),
    other.map((q) => q.id).sort((a, b) => a - b)
  );
});

test('public question contains no answer or explanation', () => {
  for (const q of drawDiagnostic(3, createSeededRandom(5))) {
    const pub = toPublicQuestion(q);
    assert.deepEqual(Object.keys(pub).sort(), [
      'concept',
      'id',
      'options',
      'question',
    ]);
    const serialized = JSON.stringify(pub);
    assert.ok(!serialized.includes('correctAnswer'));
    assert.ok(!serialized.includes('explanation'));
  }
});

test('always picking A averages near chance (25%) over many draws', () => {
  const runs = 2000;
  const random = createSeededRandom(20270101);
  let correct = 0;
  for (let run = 0; run < runs; run++) {
    for (const q of drawDiagnostic(3, random)) {
      if (q.options[0] === q.correctAnswer) correct++;
    }
  }
  const fraction = correct / (runs * 15);
  assert.ok(fraction > 0.2 && fraction < 0.3, `always-A ${fraction}`);
});

test('checkAnswer: correct, wrong, unknown id, invalid option', () => {
  const q = bank[0];
  assert.equal(checkAnswer(q.id, q.correctAnswer).correct, true);
  const wrong = q.options.find((o) => o !== q.correctAnswer);
  assert.equal(checkAnswer(q.id, wrong).correct, false);
  assert.equal(checkAnswer(99999, q.correctAnswer), null);
  assert.equal(checkAnswer(q.id, 'not an option'), null);
});

test('scoreAttempt scores, roadmaps weakest-first, rejects fakes', () => {
  const drawn = drawDiagnostic(3, createSeededRandom(11));
  const allCorrect = drawn.map((q) => ({
    questionId: q.id,
    selectedAnswer: q.correctAnswer,
  }));
  const perfect = scoreAttempt(allCorrect);
  assert.equal(perfect.score, 15);
  assert.equal(perfect.percentage, 100);
  assert.deepEqual(perfect.roadmap, []);

  const allWrong = drawn.map((q) => ({
    questionId: q.id,
    selectedAnswer: q.options.find((o) => o !== q.correctAnswer),
  }));
  const zero = scoreAttempt(allWrong);
  assert.equal(zero.score, 0);
  assert.equal(zero.weakConcepts.length, 5);
  assert.equal(zero.roadmap.length, 5);

  assert.equal(scoreAttempt([]), null);
  assert.equal(
    scoreAttempt([{ questionId: 99999, selectedAnswer: 'x' }]),
    null
  );
  assert.equal(
    scoreAttempt([allCorrect[0], allCorrect[0]]),
    null,
    'duplicate question ids rejected'
  );
  assert.equal(
    scoreAttempt([{ questionId: drawn[0].id, selectedAnswer: 'fake' }]),
    null,
    'option not in question rejected'
  );
});
