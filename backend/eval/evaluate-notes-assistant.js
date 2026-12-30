// Notes Assistant evaluation over the frozen 50-question set.
// Run from backend/:  node eval/evaluate-notes-assistant.js
//
// Counts reported (no tuning to this set — it was frozen first):
// - right section first: top citation matches expected topic+heading
// - wrong refusal: notes cover it, assistant refused
// - wrong answer: answered, but top citation is a different section
// - correct refusal: off-topic question refused
// - false answer: off-topic question answered anyway

const { answerQuestion } = require('../rag');
const { questions } = require('./notes-assistant-questions.json');

const counts = {
  rightSectionFirst: 0,
  wrongRefusal: 0,
  wrongAnswer: 0,
  correctRefusal: 0,
  falseAnswer: 0,
};

for (const item of questions) {
  const result = answerQuestion(item.question);
  const top = result.citations?.[0];

  if (item.kind === 'off-topic') {
    if (result.refused) counts.correctRefusal += 1;
    else counts.falseAnswer += 1;
    console.log(
      `${result.refused ? 'REFUSED-OK ' : 'FALSE-ANSWER'} [${item.kind}] ${item.question}`
    );
    continue;
  }

  if (result.refused) {
    counts.wrongRefusal += 1;
    console.log(`WRONG-REFUSAL [${item.kind}] ${item.question}`);
  } else if (
    top &&
    top.topicId === item.topicId &&
    top.heading === item.heading
  ) {
    counts.rightSectionFirst += 1;
    console.log(`RIGHT-FIRST   [${item.kind}] ${item.question}`);
  } else {
    counts.wrongAnswer += 1;
    console.log(
      `WRONG-SECTION [${item.kind}] ${item.question} -> ` +
        `${top ? `${top.topicId} / ${top.heading}` : 'no citation'} ` +
        `(expected ${item.topicId} / ${item.heading})`
    );
  }
}

const groundedTotal = questions.filter((q) => q.kind !== 'off-topic').length;
const offTopicTotal = questions.filter((q) => q.kind === 'off-topic').length;

console.log('\n=== Notes Assistant evaluation (frozen 2026-12-30) ===');
console.log(`Questions: ${questions.length} (${groundedTotal} in-notes, ${offTopicTotal} off-topic)`);
console.log(`Right section first: ${counts.rightSectionFirst}/${groundedTotal}`);
console.log(`Wrong refusals:      ${counts.wrongRefusal}/${groundedTotal}`);
console.log(`Wrong answers:       ${counts.wrongAnswer}/${groundedTotal}`);
console.log(`Correct refusals:    ${counts.correctRefusal}/${offTopicTotal}`);
console.log(`False answers:       ${counts.falseAnswer}/${offTopicTotal}`);
