"""Tests for the evaluator itself (not for the analyser's quality).

A perfect stub must score 100% and an always-wrong stub must score 0%;
otherwise the accuracy number printed by evaluate_analyzer.py means
nothing. The real analyser's measured accuracy is reported by running
evaluate_analyzer.py -- it is deliberately not asserted here, so a low
real score cannot be hidden by editing a test.
"""

import unittest

from evaluate_analyzer import EXAMPLES, evaluate, predict_top_topic


class EvaluatorTests(unittest.TestCase):
    def test_perfect_stub_scores_100_percent(self):
        by_scores = {id(e["concept_scores"]): e["expected_topic"] for e in EXAMPLES}
        report = evaluate(predict=lambda scores: by_scores[id(scores)])
        self.assertEqual(report["passed"], report["total"])
        self.assertEqual(report["accuracy"], 1.0)

    def test_always_wrong_stub_scores_zero(self):
        report = evaluate(predict=lambda scores: "Not A Real Topic")
        self.assertEqual(report["passed"], 0)
        self.assertEqual(report["accuracy"], 0.0)

    def test_half_right_stub_scores_half(self):
        answers = iter(
            [e["expected_topic"] if i % 2 == 0 else "Wrong"
             for i, e in enumerate(EXAMPLES)]
        )
        report = evaluate(predict=lambda scores: next(answers))
        self.assertEqual(report["accuracy"], 0.5)

    def test_examples_are_labelled_and_expected_is_weakest(self):
        self.assertGreaterEqual(len(EXAMPLES), 12)
        for example in EXAMPLES:
            percentages = {
                concept: s["correct"] / s["total"]
                for concept, s in example["concept_scores"].items()
            }
            weakest = min(percentages, key=percentages.get)
            self.assertEqual(example["expected_topic"], weakest, example["doubt"])

    def test_real_predictor_returns_a_roadmap_topic_or_none(self):
        for example in EXAMPLES:
            predicted = predict_top_topic(example["concept_scores"])
            self.assertIn(predicted, example["concept_scores"])

    def test_empty_example_set_does_not_crash(self):
        report = evaluate(examples=[], predict=lambda scores: None)
        self.assertEqual((report["passed"], report["total"], report["accuracy"]),
                         (0, 0, 0.0))


if __name__ == "__main__":
    unittest.main()
