// Run from backend/: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreEvaluation } = require('../eval/evaluate');
const harder = require('../eval/notes-assistant-questions-harder.json');

test('scoring counts each outcome once', () => {
  const questions = [
    { kind: 'grounded', question: 'q1', topicId: 'a', heading: 'H1' },
    { kind: 'reworded', question: 'q2', topicId: 'a', heading: 'H1' },
    { kind: 'harder-reworded', question: 'q3', topicId: 'b', heading: 'H2' },
    { kind: 'off-topic', question: 'q4' },
    { kind: 'off-topic-near', question: 'q5' },
  ];
  const results = [
    { refused: false, citations: [{ topicId: 'a', heading: 'H1' }] },
    { refused: true, citations: [] },
    { refused: false, citations: [{ topicId: 'a', heading: 'H1' }] },
    { refused: true, citations: [] },
    { refused: false, citations: [{ topicId: 'a', heading: 'H1' }] },
  ];
  const { counts, groundedTotal, offTopicTotal } = scoreEvaluation(
    questions,
    results
  );
  assert.deepEqual(counts, {
    rightSectionFirst: 1,
    wrongRefusal: 1,
    wrongAnswer: 1,
    correctRefusal: 1,
    falseAnswer: 1,
  });
  assert.equal(groundedTotal, 3);
  assert.equal(offTopicTotal, 2);
});

test('harder frozen set shape: 30 questions, 20 grounded, 10 near off-topic', () => {
  assert.equal(harder.questions.length, 30);
  const grounded = harder.questions.filter(
    (q) => q.kind === 'harder-reworded'
  );
  const near = harder.questions.filter((q) => q.kind === 'off-topic-near');
  assert.equal(grounded.length, 20);
  assert.equal(near.length, 10);
  for (const q of grounded) {
    assert.ok(q.topicId && q.heading, q.question);
  }
  const texts = harder.questions.map((q) => q.question.toLowerCase());
  assert.equal(new Set(texts).size, texts.length, 'no duplicate questions');
});
