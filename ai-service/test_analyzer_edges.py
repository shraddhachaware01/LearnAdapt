"""Edge cases for analyze_performance (2026-12-30 daily slice).

The 16-profile evaluation checks the roadmap's first topic. These tests
pin the boundaries the evaluation does not: exact level thresholds,
invalid scores, empty input, tie order, and ordering by exact fraction
rather than rounded percentage.
"""

import unittest

from analyzer import analyze_performance


def scores(**topics):
    return {name: {"correct": c, "total": t} for name, (c, t) in topics.items()}


class TestAnalyzerEdges(unittest.TestCase):
    def test_level_boundaries_are_exact(self):
        result = analyze_performance(scores(
            strong_edge=(4, 5),        # 80% -> Strong
            developing_edge=(1, 2),    # 50% -> Developing, not Needs Practice
            weak_edge=(49, 100),       # 49% -> Needs Practice
        ))
        analysis = result["concept_analysis"]
        self.assertEqual(analysis["strong_edge"]["level"], "Strong")
        self.assertEqual(analysis["developing_edge"]["level"], "Developing")
        self.assertEqual(analysis["weak_edge"]["level"], "Needs Practice")

    def test_roadmap_excludes_strong_topics(self):
        result = analyze_performance(scores(good=(9, 10), bad=(1, 10)))
        self.assertEqual(result["roadmap"], ["bad"])
        self.assertEqual(result["strong_concepts"], ["good"])

    def test_weakest_first_by_exact_fraction_not_rounded_percent(self):
        # 2/3 = 66.7% rounds to 67; 67/100 = 67.0%. Rounded percentages
        # tie, but 2/3 is exactly weaker and must come first.
        result = analyze_performance(scores(a=(67, 100), b=(2, 3)))
        self.assertEqual(result["roadmap"], ["b", "a"])

    def test_equal_weakness_keeps_input_order(self):
        result = analyze_performance(scores(first=(1, 4), second=(2, 8)))
        self.assertEqual(result["roadmap"], ["first", "second"])

    def test_empty_input_is_empty_not_an_error(self):
        result = analyze_performance({})
        self.assertEqual(result["roadmap"], [])
        self.assertEqual(result["concept_analysis"], {})

    def test_invalid_scores_raise(self):
        for bad in ({"correct": 5, "total": 4},    # more correct than total
                    {"correct": -1, "total": 4},   # negative
                    {"correct": 0, "total": 0}):   # no questions
            with self.assertRaises(ValueError):
                analyze_performance({"topic": bad})


if __name__ == "__main__":
    unittest.main()
