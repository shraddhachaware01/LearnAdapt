// Notes Assistant TF-IDF evaluation over frozen question sets.
// Run from backend/:
//   node eval/evaluate-notes-assistant.js            (original 50, frozen 2026-12-30)
//   node eval/evaluate-notes-assistant.js --set harder
//   node eval/evaluate-notes-assistant.js --set both
//
// Counts reported (no tuning to these sets — they were frozen first):
// - right section first: top citation matches expected topic+heading
// - wrong refusal: notes cover it, assistant refused
// - wrong answer: answered, but top citation is a different section
// - correct refusal: off-topic question refused
// - false answer: off-topic question answered anyway

const { answerQuestion } = require('../rag');
const { scoreEvaluation, formatSummary } = require('./evaluate');

const SETS = {
  original: {
    label: 'Notes Assistant evaluation (frozen 2026-12-30)',
    file: './notes-assistant-questions.json',
  },
  harder: {
    label: 'Notes Assistant harder evaluation (frozen 2027-01-01)',
    file: './notes-assistant-questions-harder.json',
  },
};

function runSet(name) {
  const set = SETS[name];
  const { questions } = require(set.file);
  const results = questions.map((item) => answerQuestion(item.question));
  const scored = scoreEvaluation(questions, results);
  scored.lines.forEach((line) => console.log(line));
  console.log(`\n${formatSummary(set.label, questions, scored)}\n`);
  return scored;
}

if (require.main === module) {
  const argIndex = process.argv.indexOf('--set');
  const choice = argIndex >= 0 ? process.argv[argIndex + 1] : 'original';
  if (choice === 'both') {
    runSet('original');
    runSet('harder');
  } else if (SETS[choice]) {
    runSet(choice);
  } else {
    console.error(`Unknown --set "${choice}". Use original, harder or both.`);
    process.exit(1);
  }
}

module.exports = { runSet, SETS };
