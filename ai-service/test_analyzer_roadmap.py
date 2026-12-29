"""Tests for weakest-first roadmap ordering in analyze_performance."""

import unittest

from analyzer import analyze_performance


def scores(**percentages):
    return {
        concept: {"correct": value // 10, "total": 10}
        for concept, value in percentages.items()
    }


class RoadmapOrderingTests(unittest.TestCase):
    def test_weakest_topic_is_first_not_earliest_taught(self):
        result = analyze_performance(scores(
            Variables=40, Functions=30, Arrays=70, Promises=80,
        ))
        self.assertEqual(
            result["roadmap"],
            ["Functions", "Variables", "Arrays"],
        )

    def test_equal_scores_keep_curriculum_order(self):
        result = analyze_performance(scores(
            Variables=30, Functions=30, Arrays=60, Objects=60,
        ))
        self.assertEqual(
            result["roadmap"],
            ["Variables", "Functions", "Arrays", "Objects"],
        )

    def test_strong_topics_stay_off_roadmap(self):
        result = analyze_performance(scores(
            Variables=90, Functions=20, Arrays=80,
        ))
        self.assertEqual(result["roadmap"], ["Functions"])
        self.assertEqual(result["strong_concepts"], ["Variables", "Arrays"])

    def test_developing_topics_follow_weak_topics_by_weakness(self):
        result = analyze_performance(scores(
            Variables=70, Functions=40, Arrays=50, Objects=20,
        ))
        self.assertEqual(
            result["roadmap"],
            ["Objects", "Functions", "Arrays", "Variables"],
        )

    def test_exact_score_breaks_rounded_percentage_tie(self):
        # Both round to 33%, but 33/100 is weaker than 1/3.
        result = analyze_performance({
            "Arrays": {"correct": 33, "total": 100},
            "Functions": {"correct": 1, "total": 3},
        })
        self.assertEqual(result["roadmap"], ["Arrays", "Functions"])

    def test_all_strong_gives_empty_roadmap(self):
        result = analyze_performance(scores(Variables=80, Functions=100))
        self.assertEqual(result["roadmap"], [])


if __name__ == "__main__":
    unittest.main()
