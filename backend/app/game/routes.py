"""API routes for the Games page: best scores, rounds and answers."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.game import service
from app.ingestion.routes import Document

router = APIRouter(prefix="/api", tags=["game"])


class NewRound(BaseModel):
    game: service.Game


class Answer(BaseModel):
    question_id: int
    option: int | None = Field(default=None, ge=0, le=3)


@router.get("/documents/{document_id}/scores")
def scores(document: Document) -> dict:
    return service.best_scores(document["id"])


@router.post("/documents/{document_id}/rounds", status_code=201)
def start(document: Document, body: NewRound) -> dict:
    return service.start_round(document["id"], body.game)


@router.post("/rounds/{round_id}/answers")
def answer(round_id: int, body: Answer) -> dict:
    try:
        return service.answer(round_id, body.question_id, body.option)
    except service.GameError as error:
        raise HTTPException(409, str(error)) from error
