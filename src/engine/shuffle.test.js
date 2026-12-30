// Guard tests for quiz validity. Run from the repo root:
//   npm test
// (Node's built-in test runner, no extra dependencies.)
//
// Background: the correct answer used to be option A in 11 of 15
// questions with options never shuffled, so always picking A scored
// 73.33%. These tests pin the fix.

import test from 'node:test';
import assert from 'node:assert/strict';

import questions from './question.js';
import {
  createSeededRandom,
  shuffleQuestionOptions,
  shuffleQuestionsOptions,
  drawDiagnosticQuestions,
} from './shuffle.js';

test('question bank has no duplicate question text', () => {
  const texts = questions.map((q) => q.question.trim().toLowerCase());
  assert.equal(new Set(texts).size, texts.length);
});

test('every question has 4 unique options including the correct answer', () => {
  assert.equal(questions.length, 30);
  for (const q of questions) {
    assert.equal(q.options.length, 4, `question ${q.id}`);
    assert.equal(new Set(q.options).size, 4, `question ${q.id}`);
    assert.ok(q.options.includes(q.correctAnswer), `question ${q.id}`);
  }
});

test('shuffle preserves all options and the correct answer text', () => {
  const random = createSeededRandom(42);
  for (const q of questions) {
    const shuffled = shuffleQuestionOptions(q, random);
    assert.deepEqual([...shuffled.options].sort(), [...q.options].sort());
    assert.equal(shuffled.correctAnswer, q.correctAnswer);
    assert.ok(shuffled.options.includes(shuffled.correctAnswer));
  }
});

test('shuffle does not mutate the source question bank', () => {
  const before = questions.map((q) => [...q.options]);
  shuffleQuestionsOptions(questions, createSeededRandom(7));
  assert.deepEqual(
    questions.map((q) => q.options),
    before
  );
});

test('same seed gives the same shuffle (deterministic for tests)', () => {
  const a = shuffleQuestionsOptions(questions, createSeededRandom(123));
  const b = shuffleQuestionsOptions(questions, createSeededRandom(123));
  assert.deepEqual(
    a.map((q) => q.options),
    b.map((q) => q.options)
  );
});

test('always picking A averages near chance (25%) over many shuffles', () => {
  const runs = 2000;
  const random = createSeededRandom(20261230);
  let correct = 0;
  for (let run = 0; run < runs; run++) {
    const shuffled = drawDiagnosticQuestions(questions, 3, random);
    for (const q of shuffled) {
      if (q.options[0] === q.correctAnswer) correct++;
    }
  }
  const fraction = correct / (runs * 15);
  assert.ok(
    fraction > 0.2 && fraction < 0.3,
    `always-A fraction ${fraction} should be near 0.25`
  );
});

test('bank holds 6 questions per concept', () => {
  const counts = {};
  for (const q of questions) counts[q.concept] = (counts[q.concept] || 0) + 1;
  assert.deepEqual(Object.values(counts).sort(), [6, 6, 6, 6, 6]);
});

test('diagnostic draw is 15 questions, 3 per concept, no repeats', () => {
  const drawn = drawDiagnosticQuestions(questions, 3, createSeededRandom(99));
  assert.equal(drawn.length, 15);
  assert.equal(new Set(drawn.map((q) => q.id)).size, 15);
  const counts = {};
  for (const q of drawn) counts[q.concept] = (counts[q.concept] || 0) + 1;
  assert.deepEqual(Object.values(counts).sort(), [3, 3, 3, 3, 3]);
  for (const q of drawn) assert.ok(q.options.includes(q.correctAnswer));
});

test('retake can draw different questions', () => {
  const a = drawDiagnosticQuestions(questions, 3, createSeededRandom(1));
  const b = drawDiagnosticQuestions(questions, 3, createSeededRandom(2));
  assert.notDeepEqual(
    a.map((q) => q.id).sort((x, y) => x - y),
    b.map((q) => q.id).sort((x, y) => x - y)
  );
});
