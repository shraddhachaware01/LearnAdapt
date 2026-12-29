"""Honest evaluation of the analyser's top roadmap topic.

What is being measured (and what is not)
-----------------------------------------
``analyzer.analyze_performance`` does NOT read free-text doubts and is not
a text classifier / TF-IDF / embedding model. It takes per-concept quiz
scores and returns a ``roadmap`` list. This evaluator therefore feeds it
labelled student score profiles and checks one thing:

    Is ``roadmap[0]`` (the first topic it tells the student to study)
    the student's weakest topic (lowest percentage)?

Each example also records a realistic doubt the student might say, for
context only -- the doubt text is never passed to the analyser, because
the analyser has no way to read it. Examples are written in normal
curriculum order (the order topics are taught / appear in a quiz), not
reordered to help the analyser. If the score is low, that is the result;
do not edit examples to inflate it -- fix the roadmap ordering instead.

Run:  python3 evaluate_analyzer.py
"""

from analyzer import analyze_performance


def _scores(**percentages):
    """Build {concept: {correct, total}} from percentages out of 10."""
    return {
        concept.replace("_", " ").replace("AsyncAwait","Async / Await").replace("ErrorHandling","Error Handling"): {"correct": value // 10, "total": 10}
        for concept, value in percentages.items()
    }


# 16 labelled profiles. expected_topic = weakest topic (lowest %),
# i.e. what a teacher would tell the student to study first.
EXAMPLES = [
    {"doubt": "Why does my variable become undefined inside the function?",
     "concept_scores": _scores(Variables=40, Functions=30, Arrays=70, Objects=60, Promises=80),
     "expected_topic": "Functions"},
    {"doubt": "I keep mixing up map, filter and reduce.",
     "concept_scores": _scores(Variables=90, Functions=70, Arrays=20, Objects=60, DOM=80),
     "expected_topic": "Arrays"},
    {"doubt": "My promise never resolves and I don't know why.",
     "concept_scores": _scores(Variables=80, Functions=60, Arrays=70, Promises=30, AsyncAwait=40),
     "expected_topic": "Promises"},
    {"doubt": "await works in one place but gives an error in another.",
     "concept_scores": _scores(Functions=80, Promises=40, AsyncAwait=20, ErrorHandling=60),
     "expected_topic": "Async / Await"},
    {"doubt": "How do I change the text of a button when it is clicked?",
     "concept_scores": _scores(Variables=70, Functions=60, DOM=30, Arrays=80),
     "expected_topic": "DOM"},
    {"doubt": "I don't understand how to read a value inside a nested object.",
     "concept_scores": _scores(Variables=60, Arrays=40, Objects=20, Functions=70),
     "expected_topic": "Objects"},
    {"doubt": "What is the difference between let, const and var?",
     "concept_scores": _scores(Variables=20, Functions=50, Arrays=60, Objects=70),
     "expected_topic": "Variables"},
    {"doubt": "My try/catch does not catch the error from the API call.",
     "concept_scores": _scores(Promises=60, AsyncAwait=40, ErrorHandling=20, Functions=80),
     "expected_topic": "Error Handling"},
    {"doubt": "Why does my loop skip the last element of the array?",
     "concept_scores": _scores(Variables=50, Functions=40, Arrays=30, Objects=80),
     "expected_topic": "Arrays"},
    {"doubt": "The page does not update after I change the variable.",
     "concept_scores": _scores(Variables=40, DOM=20, Functions=60, Arrays=70),
     "expected_topic": "DOM"},
    {"doubt": "I return a value from .then but the next step gets undefined.",
     "concept_scores": _scores(Functions=30, Promises=20, AsyncAwait=50, ErrorHandling=70),
     "expected_topic": "Promises"},
    {"doubt": "How do I copy an object without changing the original?",
     "concept_scores": _scores(Arrays=60, Objects=30, Functions=80, Variables=90),
     "expected_topic": "Objects"},
    {"doubt": "My async function returns a promise instead of the data.",
     "concept_scores": _scores(Promises=70, AsyncAwait=30, ErrorHandling=40, DOM=60),
     "expected_topic": "Async / Await"},
    {"doubt": "Why is '5' + 3 different from '5' - 3?",
     "concept_scores": _scores(Variables=30, Functions=70, Arrays=80, Objects=60),
     "expected_topic": "Variables"},
    {"doubt": "I don't know when to use throw and when to return an error.",
     "concept_scores": _scores(Functions=60, Promises=50, ErrorHandling=30, AsyncAwait=70),
     "expected_topic": "Error Handling"},
    {"doubt": "My callback runs before the data arrives.",
     "concept_scores": _scores(Functions=40, Promises=30, AsyncAwait=60, Arrays=80),
     "expected_topic": "Promises"},
]


def predict_top_topic(concept_scores):
    """The analyser's first roadmap topic, or None if roadmap is empty."""
    roadmap = analyze_performance(concept_scores)["roadmap"]
    return roadmap[0] if roadmap else None


def evaluate(examples=EXAMPLES, predict=predict_top_topic):
    """Return per-example results and overall top-topic accuracy."""
    results = []
    for example in examples:
        predicted = predict(example["concept_scores"])
        results.append({
            "doubt": example["doubt"],
            "expected_topic": example["expected_topic"],
            "predicted_topic": predicted,
            "passed": predicted == example["expected_topic"],
        })
    passed = sum(1 for r in results if r["passed"])
    total = len(results)
    return {
        "results": results,
        "passed": passed,
        "total": total,
        "accuracy": (passed / total) if total else 0.0,
    }


def main():
    report = evaluate()
    for i, r in enumerate(report["results"], 1):
        mark = "PASS" if r["passed"] else "FAIL"
        print(f"{i:2}. [{mark}] expected={r['expected_topic']!r} "
              f"predicted={r['predicted_topic']!r}  doubt: {r['doubt']}")
    print(f"\nTop-topic accuracy: {report['passed']}/{report['total']} "
          f"= {report['accuracy']:.1%}")
    print("Note: roadmap[0] is the first weak topic in input order; "
          "it is not sorted by weakness.")


if __name__ == "__main__":
    main()
