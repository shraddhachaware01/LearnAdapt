
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Dict, List, Literal

from analyzer import (
    analyze_performance,
    analyze_practice_gaps,
    analyze_combined_performance
)

app = FastAPI(
    title="LearnAdapt AI Service",
    description="AI-powered personalized learning analysis",
    version="1.0.0"
)


# Diagnostic Quiz Models
class ConceptScore(BaseModel):
    correct: int
    total: int


class StudentPerformance(BaseModel):
    concept_scores: Dict[str, ConceptScore]


# Smart Gap Detector Models
class PracticeAnswer(BaseModel):
    questionIndex: int = Field(ge=0)
    selectedAnswer: int = Field(ge=0)
    correct: bool
    timeTakenSeconds: float = Field(ge=0)
    difficulty: Literal["easy", "medium", "hard"]
    gapType: Literal["conceptual", "logical", "application"]
    skill: str = Field(min_length=1)


class PracticeResult(BaseModel):
    concept: str
    answers: List[PracticeAnswer]


class PracticePerformance(BaseModel):
    practice_results: List[PracticeResult]


# Combined Performance Model
class CombinedPerformance(BaseModel):
    diagnostic_result: Dict | None = None
    practice_results: List[PracticeResult] = Field(default_factory=list)


# Home Route
@app.get("/")
def home():
    return {
        "message": "Welcome to LearnAdapt AI Python Service!"
    }


# Health Check
@app.get("/health")
def health_check():
    return {
        "success": True,
        "message": "Python AI Service is running!"
    }


# Existing Diagnostic Analysis API
@app.post("/analyze")
def analyze_student(data: StudentPerformance):
    try:
        scores = {
            concept: score.model_dump()
            for concept, score in data.concept_scores.items()
        }

        result = analyze_performance(scores)

        return {
            "success": True,
            "message": "Student performance analyzed successfully",
            "data": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# Existing Practice Gap Analysis API
@app.post("/analyze-practice-gaps")
def analyze_practice_performance(data: PracticePerformance):
    try:
        practice_results = [
            result.model_dump()
            for result in data.practice_results
        ]

        result = analyze_practice_gaps(practice_results)

        return {
            "success": True,
            "message": "Smart Gap Detector analysis completed",
            "data": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# New Combined Diagnostic + Practice Analysis API
@app.post("/analyze-combined-performance")
def analyze_combined_student_performance(data: CombinedPerformance):
    try:
        practice_results = [
            result.model_dump()
            for result in data.practice_results
        ]

        result = analyze_combined_performance(
            data.diagnostic_result,
            practice_results
        )

        return {
            "success": True,
            "message": "Combined performance analysis completed",
            "data": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
