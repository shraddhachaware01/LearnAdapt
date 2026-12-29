
def analyze_performance(concept_scores):
    strong_concepts = []
    weak_concepts = []
    developing_concepts = []

    analysis = {}
    curriculum_order = {
        concept: index
        for index, concept in enumerate(concept_scores)
    }

    for concept, scores in concept_scores.items():
        correct = scores["correct"]
        total = scores["total"]

        if total <= 0 or correct < 0 or correct > total:
            raise ValueError(f"Invalid scores for {concept}")

        percentage = round((correct / total) * 100)

        if percentage >= 80:
            level = "Strong"
            strong_concepts.append(concept)

        elif percentage < 50:
            level = "Needs Practice"
            weak_concepts.append(concept)

        else:
            level = "Developing"
            developing_concepts.append(concept)

        analysis[concept] = {
            "correct": correct,
            "total": total,
            "percentage": percentage,
            "level": level
        }

    def by_weakness(concept):
        """Weakest (lowest exact score) first.

        Ties keep curriculum/input order, so two equally weak topics are
        still taught in the order they were assessed.
        """
        result = analysis[concept]
        return (
            result["correct"] / result["total"],
            curriculum_order[concept],
        )

    weak_concepts.sort(key=by_weakness)
    developing_concepts.sort(key=by_weakness)
    roadmap = sorted(
        weak_concepts + developing_concepts,
        key=by_weakness,
    )

    return {
        "concept_analysis": analysis,
        "strong_concepts": strong_concepts,
        "weak_concepts": weak_concepts,
        "developing_concepts": developing_concepts,
        "roadmap": roadmap
    }


def analyze_practice_gaps(practice_results):
    """
    Analyze practice answers and identify student learning gaps.

    Improvements:
    1. Validate answer data.
    2. Exclude invalid time values from average time.
    3. Require minimum attempts before classifying a gap.
    4. Analyze weak skills using valid answers.
    """

    MIN_ATTEMPTS = 3

    gap_statistics = {
        "conceptual": {
            "correct": 0,
            "total": 0,
            "time": 0,
            "valid_time_count": 0
        },
        "logical": {
            "correct": 0,
            "total": 0,
            "time": 0,
            "valid_time_count": 0
        },
        "application": {
            "correct": 0,
            "total": 0,
            "time": 0,
            "valid_time_count": 0
        }
    }

    skill_statistics = {}

    total_attempts = 0
    total_correct = 0
    total_time = 0
    valid_time_count = 0

    # STEP 1: Validate and collect practice answers
    for attempt in practice_results or []:

        answers = attempt.get("answers", [])

        if not isinstance(answers, list):
            continue

        for answer in answers:

            if not isinstance(answer, dict):
                continue

            gap_type = answer.get("gapType")
            skill = answer.get("skill")
            correct = answer.get("correct")
            time_taken = answer.get("timeTakenSeconds")

            # Validate gap category
            if gap_type not in gap_statistics:
                continue

            # Validate correctness
            if not isinstance(correct, bool):
                continue

            # Validate time separately
            valid_time = (
                isinstance(time_taken, (int, float))
                and not isinstance(time_taken, bool)
                and 0 < time_taken <= 3600
            )

            stats = gap_statistics[gap_type]

            stats["total"] += 1
            stats["correct"] += int(correct)

            total_attempts += 1
            total_correct += int(correct)

            # Include only valid time measurements
            if valid_time:
                stats["time"] += time_taken
                stats["valid_time_count"] += 1

                total_time += time_taken
                valid_time_count += 1

            # Collect skill-level performance
            if isinstance(skill, str) and skill.strip():

                skill = skill.strip()

                if skill not in skill_statistics:
                    skill_statistics[skill] = {
                        "correct": 0,
                        "total": 0
                    }

                skill_statistics[skill]["total"] += 1
                skill_statistics[skill]["correct"] += int(correct)

    # STEP 2: Analyze conceptual, logical and application gaps

    gap_analysis = {}
    weak_gaps = []
    recommendations = []

    recommendation_map = {
        "conceptual": (
            "Revise the fundamentals and study the concept "
            "using your learning notes and videos."
        ),
        "logical": (
            "Practice step-by-step reasoning and solve "
            "questions that test understanding."
        ),
        "application": (
            "Work on practical examples and coding exercises "
            "to improve application skills."
        )
    }

    for gap_type, stats in gap_statistics.items():

        total = stats["total"]
        correct = stats["correct"]

        # No answers available
        if total == 0:
            gap_analysis[gap_type] = {
                "correct": 0,
                "total": 0,
                "accuracy": 0,
                "average_time_seconds": 0,
                "status": "Not Enough Data"
            }
            continue

        accuracy = round((correct / total) * 100)

        average_time = (
            round(stats["time"] / stats["valid_time_count"], 2)
            if stats["valid_time_count"] > 0
            else 0
        )

        # Avoid strong conclusions with too few attempts
        if total < MIN_ATTEMPTS:

            status = "Not Enough Data"

        elif accuracy < 60:

            status = "Needs Improvement"
            weak_gaps.append(gap_type)

            recommendations.append({
                "gap_type": gap_type,
                "message": recommendation_map[gap_type]
            })

        elif accuracy < 80:

            status = "Developing"

        else:

            status = "Strong"

        gap_analysis[gap_type] = {
            "correct": correct,
            "total": total,
            "accuracy": accuracy,
            "average_time_seconds": average_time,
            "status": status
        }

    # STEP 3: Analyze individual skills

    weak_skills = []
    skill_analysis = {}

    for skill, stats in skill_statistics.items():

        total = stats["total"]
        correct = stats["correct"]

        accuracy = round((correct / total) * 100)

        if total < MIN_ATTEMPTS:
            status = "Not Enough Data"

        elif accuracy < 60:
            status = "Needs Improvement"
            weak_skills.append(skill)

        elif accuracy < 80:
            status = "Developing"

        else:
            status = "Strong"

        skill_analysis[skill] = {
            "correct": correct,
            "total": total,
            "accuracy": accuracy,
            "status": status
        }

    # STEP 4: Calculate overall performance

    overall_accuracy = (
        round((total_correct / total_attempts) * 100)
        if total_attempts > 0
        else 0
    )

    average_answer_time = (
        round(total_time / valid_time_count, 2)
        if valid_time_count > 0
        else 0
    )

    # STEP 5: Return analysis

    return {
        "total_questions_analyzed": total_attempts,
        "overall_accuracy": overall_accuracy,
        "average_answer_time_seconds": average_answer_time,
        "valid_time_measurements": valid_time_count,
        "gap_analysis": gap_analysis,
        "weak_gaps": weak_gaps,
        "skill_analysis": skill_analysis,
        "weak_skills": weak_skills,
        "recommendations": recommendations,
        "message": (
            "Practice performance analyzed successfully."
            if total_attempts > 0
            else "Complete practice questions to generate gap analysis."
        )
    }

def analyze_combined_performance(diagnostic_result, practice_results):
    """
    Combines diagnostic quiz baseline with ongoing
    practice performance without averaging their scores.
    """

    diagnostic_baseline = None

    # 1. Analyze the latest diagnostic quiz
    if diagnostic_result:
        concept_scores = diagnostic_result.get("conceptScores", {})

        strong_concepts = []
        weak_concepts = []
        developing_concepts = []

        concept_analysis = {}

        for concept, percentage in concept_scores.items():

            if (
                not isinstance(percentage, (int, float))
                or isinstance(percentage, bool)
                or percentage < 0
                or percentage > 100
            ):
                continue

            percentage = round(percentage)

            if percentage >= 80:
                level = "Strong"
                strong_concepts.append(concept)

            elif percentage < 50:
                level = "Needs Practice"
                weak_concepts.append(concept)

            else:
                level = "Developing"
                developing_concepts.append(concept)

            concept_analysis[concept] = {
                "percentage": percentage,
                "level": level
            }

        diagnostic_baseline = {
            "overall_score": diagnostic_result.get("score", 0),
            "overall_percentage": diagnostic_result.get("percentage", 0),
            "concept_analysis": concept_analysis,
            "strong_concepts": strong_concepts,
            "weak_concepts": weak_concepts,
            "developing_concepts": developing_concepts
        }

    # 2. Analyze ongoing practice performance
    practice_analysis = analyze_practice_gaps(practice_results)

    # 3. Analyze topic-wise learning progress
    learning_progress = analyze_learning_progress(practice_results)

    return {
        "diagnostic_baseline": diagnostic_baseline,
        "practice_analysis": practice_analysis,
        "learning_progress": learning_progress,
        "message": (
            "Diagnostic, practice and learning progress "
            "analysis completed successfully."
        )
    }



def analyze_learning_progress(practice_results):
    """
    Track topic-wise learning progress across practice sessions.
    """

    from datetime import datetime

    topic_sessions = {}

    # STEP 1: Group sessions by topic
    for result in practice_results or []:

        if not isinstance(result, dict):
            continue

        topic = result.get("concept")
        answers = result.get("answers", [])
        created_at = result.get("createdAt")

        if not isinstance(topic, str) or not topic.strip():
            continue

        if not isinstance(answers, list) or not answers:
            continue

        # Require a valid timestamp for chronological comparison
        if isinstance(created_at, str):
            try:
                created_at = datetime.fromisoformat(
                    created_at.replace("Z", "+00:00")
                )
            except ValueError:
                continue

        if not isinstance(created_at, datetime):
            continue

        # Calculate session accuracy using valid answers
        valid_answers = [
            answer for answer in answers
            if isinstance(answer, dict)
            and isinstance(answer.get("correct"), bool)
        ]

        if not valid_answers:
            continue

        correct_answers = sum(
            answer["correct"] for answer in valid_answers
        )

        accuracy = round(
            (correct_answers / len(valid_answers)) * 100
        )

        topic = topic.strip()

        if topic not in topic_sessions:
            topic_sessions[topic] = []

        topic_sessions[topic].append({
            "date": created_at,
            "accuracy": accuracy,
            "total_questions": len(valid_answers)
        })

    # STEP 2: Analyze progress for each topic
    progress_analysis = {}

    for topic, sessions in topic_sessions.items():

        sessions.sort(key=lambda session: session["date"])

        history = [
            {
                "session": index + 1,
                "accuracy": session["accuracy"],
                "total_questions": session["total_questions"],
                "date": session["date"].isoformat()
            }
            for index, session in enumerate(sessions)
        ]

        session_count = len(sessions)

        if session_count < 2:
            progress_analysis[topic] = {
                "total_sessions": session_count,
                "trend": "Not Enough Data",
                "session_history": history,
                "message": "Complete at least two practice sessions "
                           "to track your progress."
            }
            continue

        # STEP 3: Compare older and recent sessions
        midpoint = session_count // 2

        older_sessions = sessions[:midpoint]
        recent_sessions = sessions[midpoint:]

        previous_accuracy = round(
            sum(s["accuracy"] for s in older_sessions)
            / len(older_sessions)
        )

        recent_accuracy = round(
            sum(s["accuracy"] for s in recent_sessions)
            / len(recent_sessions)
        )

        improvement = recent_accuracy - previous_accuracy

        if improvement >= 5:
            trend = "Improving"
        elif improvement <= -5:
            trend = "Declining"
        else:
            trend = "Stable"

        progress_analysis[topic] = {
            "total_sessions": session_count,
            "previous_accuracy": previous_accuracy,
            "recent_accuracy": recent_accuracy,
            "improvement_percentage_points": improvement,
            "trend": trend,
            "session_history": history
        }

    return {
        "topic_progress": progress_analysis,
        "message": "Learning progress analyzed successfully."
    }
