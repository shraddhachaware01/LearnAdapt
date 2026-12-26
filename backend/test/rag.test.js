// Unit tests for the TF-IDF RAG assistant over the course notes.
// Run from backend/:  npm test   (node --test, no extra dependencies)

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  tokenize,
  createIndex,
  answerQuestion,
  listTopics,
} = require('../rag');
const { notesCorpus } = require('../notesCorpus');

test('corpus covers the 12 JavaScript notes topics', () => {
  assert.equal(notesCorpus.length, 12);
  const ids = notesCorpus.map((topic) => topic.id);
  assert.ok(ids.includes('promises'));
  assert.ok(ids.includes('async-await'));
  assert.equal(new Set(ids).size, ids.length, 'topic ids are unique');
  for (const topic of notesCorpus) {
    assert.ok(topic.sections.length >= 3, `${topic.id} has sections`);
  }
  assert.equal(listTopics().length, 12);
});

test('tokenize lowercases, drops stopwords and stems plurals', () => {
  assert.deepEqual(tokenize('What are the Promise states?'), [
    'promis',
    'stat',
  ]);
  // Singular and plural forms must conflate or retrieval misses matches.
  assert.deepEqual(tokenize('promises'), tokenize('promise'));
  assert.deepEqual(tokenize('variables'), tokenize('variable'));
  assert.deepEqual(tokenize(''), []);
  assert.deepEqual(tokenize(null), []);
});

test('retrieval ranks the matching topic first', () => {
  const index = createIndex();
  const cases = [
    ['What are the three states of a promise?', 'promises'],
    ['difference between let and const', 'variables'],
    ['how do I remove the last element of an array?', 'arrays'],
    ['null vs undefined', 'data-types'],
    ['how does await work in async functions?', 'async-await'],
    ['what does map do to an array?', 'arrays'],
    ['why does typeof null return object?', 'data-types'],
    ['how to access object properties with bracket notation', 'objects'],
  ];
  for (const [question, expectedTopic] of cases) {
    const [top] = index.retrieve(question, { topK: 1 });
    assert.ok(top, `no result for: ${question}`);
    assert.equal(top.chunk.topicId, expectedTopic, question);
    assert.ok(top.score > 0.08, `${question} score ${top.score}`);
  }
});

test('grounded answer cites topic title, heading and score', () => {
  const result = answerQuestion('What are the three states of a promise?');
  assert.equal(result.grounded, true);
  assert.equal(result.refused, false);
  assert.ok(result.citations.length >= 1);
  const [citation] = result.citations;
  assert.equal(citation.title, 'JavaScript Promises');
  assert.equal(citation.heading, 'The three promise states');
  assert.equal(typeof citation.score, 'number');
  assert.ok(citation.score > 0 && citation.score <= 1);
  // Extractive: the answer quotes the notes rather than inventing text.
  assert.match(result.answer, /pending/);
  assert.match(result.answer, /fulfilled/);
  assert.match(result.answer, /\[1\]/);
});

test('multi-section question cites each side of the comparison', () => {
  const result = answerQuestion('difference between let and const');
  assert.equal(result.refused, false);
  const headings = result.citations.map((citation) => citation.heading);
  assert.ok(headings.some((heading) => heading.startsWith('const')));
  assert.ok(headings.some((heading) => heading.startsWith('let')));
});

test('off-topic questions are refused with no citations', () => {
  const offTopic = [
    'what is photosynthesis?',
    'who won the cricket match yesterday?',
    'best recipe for biryani',
    'explain quantum computing and black holes',
    'hello',
  ];
  for (const question of offTopic) {
    const result = answerQuestion(question);
    assert.equal(result.refused, true, question);
    assert.equal(result.grounded, false, question);
    assert.deepEqual(result.citations, [], question);
    assert.match(result.answer, /could not find this in your/i);
  }
});

test('topics absent from the notes are refused, not guessed', () => {
  // These share a word with the notes ("javascript", "loop", "operator")
  // but the concept itself is not covered, so coverage stays too low.
  const notCovered = [
    'what is a closure in javascript?',
    'what is hoisting in javascript?',
    'event loop',
    'spread operator',
    'how do I center a div with CSS flexbox?',
  ];
  for (const question of notCovered) {
    assert.equal(answerQuestion(question).refused, true, question);
  }
});

test('empty and stopword-only questions are refused', () => {
  assert.equal(answerQuestion('').refused, true);
  assert.equal(answerQuestion('what is the?').refused, true);
});
