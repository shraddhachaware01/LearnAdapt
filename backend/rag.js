// ============================================
// GROUNDED RAG OVER COURSE NOTES (TF-IDF)
// ============================================
// Retrieval-Augmented Generation without an LLM or embeddings:
//
//   1. Chunking   — the notes corpus (notesCorpus.js) is split into small
//                   sections; each section is one retrievable chunk.
//   2. Retrieval  — TF-IDF vectors + cosine similarity rank chunks against
//                   the student's question. Keyword matching, not meaning:
//                   a question must share vocabulary with the notes.
//   3. Answer     — extractive: the reply is assembled only from sentences
//                   in the retrieved chunks, each with a citation
//                   (topic title, section heading, similarity score).
//   4. Refusal    — if the best chunk scores below the threshold, the
//                   assistant says the notes do not cover it instead of
//                   guessing.
//
// No API key, no extra dependencies: plain Node.js.

const { notesCorpus } = require('./notesCorpus');

// Minimum cosine similarity for the best chunk to count as "covered".
// Calibrated against the corpus in test/rag.test.js: genuine notes
// questions score well above this, off-topic questions score ~0.
const DEFAULT_THRESHOLD = 0.08;

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'what', 'why', 'how', 'when', 'where', 'which', 'who', 'whom',
  'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will',
  'i', 'you', 'we', 'they', 'he', 'she', 'it', 'that', 'these', 'those',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'without', 'by', 'from',
  'and', 'or', 'but', 'if', 'then', 'than', 'so', 'as', 'into', 'about',
  'me', 'my', 'your', 'our', 'their', 'please', 'explain', 'tell',
  'hello', 'hi', 'hey', 'thanks', 'thank', 'okay',
  'difference', 'between', 'use', 'used', 'using', 'give', 'example',
]);

// Very light stemming so "loops" matches "loop" and "rejected" matches
// "rejection"-style variants only where the suffix rule lines up. Kept
// deliberately simple and predictable rather than a full stemmer.
function stem(token) {
  let stemmed = token;
  if (stemmed.length > 5 && stemmed.endsWith('ies')) {
    stemmed = `${stemmed.slice(0, -3)}y`;
  } else if (/(sses|xes|zes|ches|shes)$/.test(stemmed)) {
    stemmed = stemmed.slice(0, -2);
  } else if (stemmed.length > 3 && stemmed.endsWith('s') && !stemmed.endsWith('ss')) {
    stemmed = stemmed.slice(0, -1);
  }
  if (stemmed.length > 5 && stemmed.endsWith('ing')) stemmed = stemmed.slice(0, -3);
  else if (stemmed.length > 4 && stemmed.endsWith('ed')) stemmed = stemmed.slice(0, -2);
  // Conflate remove/removing, handle/handling, promise/promises etc.
  if (stemmed.length > 4 && stemmed.endsWith('e')) stemmed = stemmed.slice(0, -1);
  return stemmed;
}

function tokenize(text) {
  if (typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ''))
    .filter((token) => token.length > 1 && !STOPWORDS.has(token))
    .map(stem);
}

// Flatten topics into chunks. Title/heading/keywords are indexed with extra
// weight (repeated) because a question naming the topic or section is a
// strong signal; only `text` (and `code`) is ever quoted in an answer.
function buildChunks(corpus) {
  const chunks = [];
  for (const topic of corpus) {
    for (const section of topic.sections) {
      chunks.push({
        topicId: topic.id,
        title: topic.title,
        category: topic.category,
        heading: section.heading,
        text: section.text,
        code: section.code || null,
        indexText: [
          topic.title, topic.title,
          section.heading, section.heading,
          section.keywords || '',
          section.text,
        ].join(' '),
      });
    }
  }
  return chunks;
}

function createIndex(corpus = notesCorpus) {
  const chunks = buildChunks(corpus);

  // Document frequency per term, then smoothed inverse document frequency.
  const documentFrequency = new Map();
  const chunkTokens = chunks.map((chunk) => tokenize(chunk.indexText));
  for (const tokens of chunkTokens) {
    for (const term of new Set(tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
  }
  const idf = new Map();
  for (const [term, df] of documentFrequency) {
    idf.set(term, Math.log((chunks.length + 1) / (df + 1)) + 1);
  }

  const vectorize = (tokens) => {
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
    const vector = new Map();
    let norm = 0;
    for (const [term, count] of counts) {
      const weight = (1 + Math.log(count)) * (idf.get(term) || 0);
      if (weight > 0) {
        vector.set(term, weight);
        norm += weight * weight;
      }
    }
    return { vector, norm: Math.sqrt(norm) };
  };

  chunks.forEach((chunk, i) => {
    chunk.terms = new Set(chunkTokens[i]);
  });
  const chunkVectors = chunkTokens.map(vectorize);

  function retrieve(query, { topK = 3 } = {}) {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) return [];
    const { vector: queryVector, norm: queryNorm } = vectorize(queryTokens);
    if (queryNorm === 0) return [];

    return chunks
      .map((chunk, i) => {
        const { vector, norm } = chunkVectors[i];
        if (norm === 0) return { chunk, score: 0 };
        let dot = 0;
        for (const [term, weight] of queryVector) {
          const chunkWeight = vector.get(term);
          if (chunkWeight) dot += weight * chunkWeight;
        }
        return { chunk, score: dot / (queryNorm * norm) };
      })
      .filter((result) => result.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  return { chunks, idf, retrieve };
}

const defaultIndex = createIndex();

// Pick the sentences from a chunk that share the most (IDF-weighted)
// vocabulary with the question, keeping their original order.
function bestSentences(chunk, queryTerms, idf, maxSentences = 2) {
  const sentences = chunk.text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  if (sentences.length <= maxSentences) return sentences;

  const scored = sentences.map((sentence, position) => {
    const terms = new Set(tokenize(sentence));
    let score = 0;
    for (const term of queryTerms) {
      if (terms.has(term)) score += idf.get(term) || 0;
    }
    return { sentence, position, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || a.position - b.position)
    .slice(0, maxSentences)
    .sort((a, b) => a.position - b.position)
    .map((item) => item.sentence);
}

/**
 * Answer a question strictly from the notes corpus.
 * Returns { grounded, refused, answer, citations, threshold } where each
 * citation is { topicId, title, heading, score }.
 */
function answerQuestion(
  question,
  { index = defaultIndex, threshold = DEFAULT_THRESHOLD, topK = 3 } = {}
) {
  const results = index.retrieve(question, { topK });
  const best = results[0];

  // A single shared word is not coverage: "who won the cricket match"
  // matches "matching case" in the switch notes. Require a majority of
  // the question's content terms to actually appear in the retrieved
  // chunks (union, so multi-part questions like let-vs-const can span
  // sections) as well as a minimum similarity score.
  const queryTerms = new Set(tokenize(question));
  const coveredTerms = new Set();
  for (const result of results) {
    for (const term of queryTerms) {
      if (result.chunk.terms.has(term)) coveredTerms.add(term);
    }
  }
  const coverage =
    queryTerms.size === 0 ? 0 : coveredTerms.size / queryTerms.size;

  if (!best || best.score < threshold || coverage <= 0.5) {
    return {
      grounded: false,
      refused: true,
      answer:
        'I could not find this in your JavaScript course notes, so I will ' +
        'not guess. Try asking about a notes topic — variables, data types, ' +
        'operators, conditionals, loops, functions, arrays, objects, ' +
        'promises, async/await or error handling — or switch to the AI ' +
        'Tutor mode for a general answer.',
      citations: [],
      threshold,
    };
  }

  // Keep supporting chunks that are reasonably close to the best match so
  // the answer stays focused instead of padding with weak matches.
  const used = results.filter(
    (result) => result.score >= Math.max(threshold, best.score * 0.45)
  );

  const citations = used.map((result) => ({
    topicId: result.chunk.topicId,
    title: result.chunk.title,
    heading: result.chunk.heading,
    score: Math.round(result.score * 10000) / 10000,
  }));

  const lines = ['From your course notes:', ''];
  used.forEach((result, i) => {
    const sentences = bestSentences(result.chunk, queryTerms, index.idf);
    lines.push(`- ${sentences.join(' ')} [${i + 1}]`);
  });

  const topCode = used.find((result) => result.chunk.code)?.chunk.code;
  if (topCode) {
    lines.push('', 'Example from the notes:', '', '```js', topCode, '```');
  }

  return {
    grounded: true,
    refused: false,
    answer: lines.join('\n'),
    citations,
    threshold,
  };
}

function listTopics(corpus = notesCorpus) {
  return corpus.map((topic) => ({
    id: topic.id,
    title: topic.title,
    category: topic.category,
    sections: topic.sections.map((section) => section.heading),
  }));
}

module.exports = {
  DEFAULT_THRESHOLD,
  tokenize,
  createIndex,
  answerQuestion,
  listTopics,
};
