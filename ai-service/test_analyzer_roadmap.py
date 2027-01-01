"""End-to-end weakest-first roadmap ordering (2027-01-01 daily slice).

The 16-profile evaluation (evaluate_analyzer.py) checks only
``roadmap[0]``. These tests prove the whole roadmap ordering on the
same 16 labelled profiles: every roadmap topic is no stronger than
the one after it (exact ``correct / total`` fractions, ties in
curriculum/input order), strong topics (80%+) never appear, and the
weak / developing sub-lists are weakest-first too. This is the test
module the README's evaluation commands already named.
"""

import unittest

from analyzer import analyze_performance
from evaluate_analyzer import EXAMPLES, evaluate


def _fraction(scores, concept):
    entry = scores[concept]
    return entry["correct"] / entry["total"]


def _expected_order(scores, concepts):
    """Weakest-first, ties in input order -- computed independently."""
    input_order = {concept: i for i, concept in enumerate(scores)}
    return sorted(concepts,
                  key=lambda c: (_fraction(scores, c), input_order[c]))


class TestRoadmapWeakestFirstEndToEnd(unittest.TestCase):
    def test_evaluation_top_topic_is_weakest_on_all_16_profiles(self):
        report = evaluate()
        self.assertEqual((report["passed"], report["total"]), (16, 16))
        self.assertEqual(report["accuracy"], 1.0)

    def test_full_roadmap_is_weakest_first_on_every_profile(self):
        for example in EXAMPLES:
            scores = example["concept_scores"]
            with self.subTest(doubt=example["doubt"]):
                result = analyze_performance(scores)
                roadmap = result["roadmap"]
                # Same topics, independently computed weakest-first order.
                self.assertEqual(
                    roadmap, _expected_order(scores, roadmap))
                # Fractions never decrease along the roadmap.
                fractions = [_fraction(scores, c) for c in roadmap]
                self.assertEqual(fractions, sorted(fractions))
                self.assertEqual(roadmap[0], example["expected_topic"])

    def test_roadmap_contains_exactly_the_non_strong_topics(self):
        for example in EXAMPLES:
            scores = example["concept_scores"]
            with self.subTest(doubt=example["doubt"]):
                result = analyze_performance(scores)
                non_strong = [c for c in scores
                              if _fraction(scores, c) < 0.8]
                self.assertEqual(sorted(result["roadmap"]),
                                 sorted(non_strong))
                for concept in result["strong_concepts"]:
                    self.assertNotIn(concept, result["roadmap"])

    def test_weak_and_developing_lists_are_weakest_first(self):
        for example in EXAMPLES:
            scores = example["concept_scores"]
            with self.subTest(doubt=example["doubt"]):
                result = analyze_performance(scores)
                for key in ("weak_concepts", "developing_concepts"):
                    self.assertEqual(
                        result[key],
                        _expected_order(scores, result[key]), key)
                # Every weak topic precedes every developing topic.
                if result["weak_concepts"] and \
                        result["developing_concepts"]:
                    self.assertLess(
                        result["roadmap"].index(
                            result["weak_concepts"][-1]),
                        result["roadmap"].index(
                            result["developing_concepts"][0]))


if __name__ == "__main__":
    unittest.main()
