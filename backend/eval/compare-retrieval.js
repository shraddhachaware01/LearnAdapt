// TF-IDF vs embeddings comparison on the SAME frozen question sets,
// judged by the SAME scoring code (backend/eval/evaluate.js).
//
// Run from backend/:
//   node eval/compare-retrieval.js                 # TF-IDF side only if no key
//   GEMINI_API_KEY=... node eval/compare-retrieval.js --set both
//
// The key is read from the environment only — never commit it, never
// paste it in chat. Without a key this prints the TF-IDF results and
// states plainly that the embeddings run is pending; it does not
// invent an embeddings column. Hashing/n-gram vectors are NOT used
// as a stand-in: they are not semantic embeddings.
//
// Embeddings side: Gemini embedding API (model from
// GEMINI_EMBEDDING_MODEL, default gemini-embedding-001 — check the
// current model name in Google AI Studio before a measured run).
// Each notes chunk is embedded once (RETRIEVAL_DOCUMENT), each
// question once (RETRIEVAL_QUERY), ranked by cosine similarity.
// Refusal: best score below EMBEDDING_THRESHOLD (default 0.55) means
// "not covered". That threshold is a starting guess, NOT calibrated —
// a measured run must report the score distribution and justify the
// threshold instead of tuning it quietly to the frozen sets.

const { scoreEvaluation, formatSummary } = require('./evaluate');

const SET_FILES = {
  original: './notes-assistant-questions.json',
  harder: './notes-assistant-questions-harder.json',
};

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
    throw new Error('cosineSimilarity needs two equal-length vectors');
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// chunks: [{ topicId, title, heading }], chunkVectors aligned,
// queryVector for one question. Returns answer-shape result identical
// to the TF-IDF side so scoring is shared.
function embeddingResult(chunks, chunkVectors, queryVector, threshold) {
  const ranked = chunks
    .map((chunk, i) => ({
      chunk,
      score: cosineSimilarity(queryVector, chunkVectors[i]),
    }))
    .sort((x, y) => y.score - x.score);
  const best = ranked[0];
  if (!best || best.score < threshold) {
    return { refused: true, grounded: false, citations: [], bestScore: best?.score ?? 0 };
  }
  return {
    refused: false,
    grounded: true,
    bestScore: best.score,
    citations: ranked.slice(0, 3).map(({ chunk, score }) => ({
      topicId: chunk.topicId,
      title: chunk.title,
      heading: chunk.heading,
      score: Math.round(score * 10000) / 10000,
    })),
  };
}

function buildComparisonTable(rows) {
  // rows: [{ set, method, counts, groundedTotal, offTopicTotal }]
  const header =
    '| Set | Method | Right section first | Wrong refusals | Wrong section | Off-topic refused | False answers |';
  const divider = '| --- | --- | --- | --- | --- | --- | --- |';
  const body = rows.map(
    (r) =>
      `| ${r.set} | ${r.method} | ${r.counts.rightSectionFirst}/${r.groundedTotal} | ` +
      `${r.counts.wrongRefusal}/${r.groundedTotal} | ${r.counts.wrongAnswer}/${r.groundedTotal} | ` +
      `${r.counts.correctRefusal}/${r.offTopicTotal} | ${r.counts.falseAnswer}/${r.offTopicTotal} |`
  );
  return [header, divider, ...body].join('\n');
}

async function embedTexts(texts, taskType, { apiKey, model, fetchImpl = fetch }) {
  const vectors = [];
  const batchSize = 50;
  for (let start = 0; start < texts.length; start += batchSize) {
    const batch = texts.slice(start, start + batchSize);
    const response = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          requests: batch.map((text) => ({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            taskType,
          })),
        }),
      }
    );
    if (!response.ok) {
      throw new Error(
        `Gemini embedding request failed: HTTP ${response.status}. ` +
          'Check GEMINI_EMBEDDING_MODEL is a current embedding model.'
      );
    }
    const data = await response.json();
    for (const embedding of data.embeddings || []) {
      vectors.push(embedding.values);
    }
  }
  if (vectors.length !== texts.length) {
    throw new Error(
      `Expected ${texts.length} embeddings, got ${vectors.length}`
    );
  }
  return vectors;
}

async function main() {
  const { answerQuestion, createIndex } = require('../rag');
  const argIndex = process.argv.indexOf('--set');
  const choice = argIndex >= 0 ? process.argv[argIndex + 1] : 'both';
  const setNames = choice === 'both' ? Object.keys(SET_FILES) : [choice];
  for (const name of setNames) {
    if (!SET_FILES[name]) {
      console.error(`Unknown --set "${name}". Use original, harder or both.`);
      process.exit(1);
    }
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
  const threshold = Number(process.env.EMBEDDING_THRESHOLD || 0.55);

  const rows = [];
  const questionsBySet = {};
  for (const name of setNames) {
    const { questions } = require(SET_FILES[name]);
    questionsBySet[name] = questions;
    const results = questions.map((q) => answerQuestion(q.question));
    const scored = scoreEvaluation(questions, results);
    console.log(`${formatSummary(`TF-IDF — ${name} set`, questions, scored)}\n`);
    rows.push({ set: name, method: 'TF-IDF', ...scored });
  }

  if (!apiKey) {
    console.log(
      'Embeddings side: PENDING — GEMINI_API_KEY is not set in this ' +
        'environment, so no embeddings numbers exist yet. Run:\n' +
        '  cd backend && GEMINI_API_KEY=<your key> node eval/compare-retrieval.js --set both\n' +
        'Set the key in your own terminal only; never commit it.'
    );
    console.log(`\n${buildComparisonTable(rows)}`);
    return;
  }

  const { chunks } = createIndex();
  const chunkTexts = chunks.map(
    (chunk) => `${chunk.title} — ${chunk.heading}\n${chunk.text}`
  );
  const chunkVectors = await embedTexts(chunkTexts, 'RETRIEVAL_DOCUMENT', {
    apiKey,
    model,
  });

  for (const name of setNames) {
    const questions = questionsBySet[name];
    const queryVectors = await embedTexts(
      questions.map((q) => q.question),
      'RETRIEVAL_QUERY',
      { apiKey, model }
    );
    const results = queryVectors.map((vector) =>
      embeddingResult(chunks, chunkVectors, vector, threshold)
    );
    const scored = scoreEvaluation(questions, results);
    console.log(
      `${formatSummary(
        `Embeddings (${model}, threshold ${threshold}) — ${name} set`,
        questions,
        scored
      )}\n`
    );
    rows.push({ set: name, method: `Embeddings (${model})`, ...scored });
  }

  console.log(buildComparisonTable(rows));
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = {
  cosineSimilarity,
  embeddingResult,
  buildComparisonTable,
  embedTexts,
};
