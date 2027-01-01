// Mock-vector tests for the embeddings comparison harness.
// These prove the maths/report shape only — they are NOT a measured
// embeddings result. Run from backend/: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  cosineSimilarity,
  embeddingResult,
  buildComparisonTable,
  embedTexts,
} = require('../eval/compare-retrieval');

test('cosine similarity: identical = 1, orthogonal = 0, opposite = -1', () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [-1, 0]), -1);
  assert.throws(() => cosineSimilarity([1], [1, 2]));
});

const chunks = [
  { topicId: 'promises', title: 'Promises', heading: 'States' },
  { topicId: 'arrays', title: 'Arrays', heading: 'Indexes' },
];
const chunkVectors = [
  [1, 0],
  [0, 1],
];

test('embedding result cites closest chunk above threshold', () => {
  const result = embeddingResult(chunks, chunkVectors, [0.9, 0.1], 0.55);
  assert.equal(result.refused, false);
  assert.equal(result.citations[0].topicId, 'promises');
});

test('embedding result refuses below threshold', () => {
  const result = embeddingResult(chunks, chunkVectors, [0.7, 0.7], 0.9);
  assert.equal(result.refused, true);
  assert.deepEqual(result.citations, []);
});

test('comparison table renders counts with denominators', () => {
  const table = buildComparisonTable([
    {
      set: 'original',
      method: 'TF-IDF',
      counts: {
        rightSectionFirst: 38,
        wrongRefusal: 1,
        wrongAnswer: 1,
        correctRefusal: 10,
        falseAnswer: 0,
      },
      groundedTotal: 40,
      offTopicTotal: 10,
    },
  ]);
  assert.match(table, /\| original \| TF-IDF \| 38\/40 \|/);
});

test('embedTexts sends key in header, never in URL, parses vectors', async () => {
  let seenUrl = '';
  let seenHeaders = {};
  const fakeFetch = async (url, options) => {
    seenUrl = url;
    seenHeaders = options.headers;
    return {
      ok: true,
      json: async () => ({
        embeddings: [{ values: [0.1, 0.2] }, { values: [0.3, 0.4] }],
      }),
    };
  };
  const vectors = await embedTexts(['a', 'b'], 'RETRIEVAL_QUERY', {
    apiKey: 'test-key-not-real',
    model: 'gemini-embedding-001',
    fetchImpl: fakeFetch,
  });
  assert.deepEqual(vectors, [
    [0.1, 0.2],
    [0.3, 0.4],
  ]);
  assert.ok(!seenUrl.includes('test-key-not-real'));
  assert.equal(seenHeaders['x-goog-api-key'], 'test-key-not-real');
});
