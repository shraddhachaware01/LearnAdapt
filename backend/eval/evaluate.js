// Pure scoring for Notes Assistant evaluation sets, shared by the
// TF-IDF eval CLI and the TF-IDF-vs-embeddings comparison harness.
// Keeping this separate from retrieval means both methods are judged
// by exactly the same rules on exactly the same frozen questions.
//
// A question is off-topic when kind starts with "off-topic"
// (off-topic, off-topic-near). Everything else is grounded and must
// cite the expected topic+heading first.

function isOffTopic(item) {
  return typeof item.kind === 'string' && item.kind.startsWith('off-topic');
}

// results: array aligned with questions, each
// { refused: boolean, citations: [{ topicId, heading }] }
function scoreEvaluation(questions, results) {
  const counts = {
    rightSectionFirst: 0,
    wrongRefusal: 0,
    wrongAnswer: 0,
    correctRefusal: 0,
    falseAnswer: 0,
  };
  const lines = [];

  questions.forEach((item, i) => {
    const result = results[i] || { refused: true, citations: [] };
    const top = result.citations && result.citations[0];

    if (isOffTopic(item)) {
      if (result.refused) {
        counts.correctRefusal += 1;
        lines.push(`REFUSED-OK    [${item.kind}] ${item.question}`);
      } else {
        counts.falseAnswer += 1;
        lines.push(
          `FALSE-ANSWER  [${item.kind}] ${item.question} -> ` +
            `${top ? `${top.topicId} / ${top.heading}` : 'no citation'}`
        );
      }
      return;
    }

    if (result.refused) {
      counts.wrongRefusal += 1;
      lines.push(`WRONG-REFUSAL [${item.kind}] ${item.question}`);
    } else if (top && top.topicId === item.topicId && top.heading === item.heading) {
      counts.rightSectionFirst += 1;
      lines.push(`RIGHT-FIRST   [${item.kind}] ${item.question}`);
    } else {
      counts.wrongAnswer += 1;
      lines.push(
        `WRONG-SECTION [${item.kind}] ${item.question} -> ` +
          `${top ? `${top.topicId} / ${top.heading}` : 'no citation'} ` +
          `(expected ${item.topicId} / ${item.heading})`
      );
    }
  });

  const groundedTotal = questions.filter((q) => !isOffTopic(q)).length;
  const offTopicTotal = questions.length - groundedTotal;
  return { counts, lines, groundedTotal, offTopicTotal };
}

function formatSummary(label, questions, scored) {
  const { counts, groundedTotal, offTopicTotal } = scored;
  return [
    `=== ${label} ===`,
    `Questions: ${questions.length} (${groundedTotal} in-notes, ${offTopicTotal} off-topic)`,
    `Right section first: ${counts.rightSectionFirst}/${groundedTotal}`,
    `Wrong refusals:      ${counts.wrongRefusal}/${groundedTotal}`,
    `Wrong answers:       ${counts.wrongAnswer}/${groundedTotal}`,
    `Correct refusals:    ${counts.correctRefusal}/${offTopicTotal}`,
    `False answers:       ${counts.falseAnswer}/${offTopicTotal}`,
  ].join('\n');
}

module.exports = { isOffTopic, scoreEvaluation, formatSummary };
