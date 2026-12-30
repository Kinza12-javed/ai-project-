"""API routes for the AI Teacher page: explanations of free questions and teach-back."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.ingestion.routes import Document
from app.teacher import service

router = APIRouter(prefix="/api", tags=["teacher"])


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=500, pattern=r"\S")
    level: service.Level = "student"
    follows: int | None = Field(default=None, description="The explanation that was given just before")


class TeachBack(BaseModel):
    text: str = Field(min_length=10, max_length=4000)


@router.post("/documents/{document_id}/explanations")
def explain(document: Document, body: Question) -> dict:
    return service.explain(document["id"], body.question, body.level, body.follows)


@router.post("/explanations/{explanation_id}/teach-back")
def teach_back(explanation_id: int, body: TeachBack) -> dict:
    explanation = service.find_explanation(explanation_id)
    if explanation is None:
        raise HTTPException(404, "This explanation was not found. Its document may have been deleted.")
    return service.check_explanation(explanation, body.text)
