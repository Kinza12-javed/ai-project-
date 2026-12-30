"""API routes for the chat: ask a question, read and clear the history."""
import json

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.db import connect
from app.generation.answer import answer_question
from app.ingestion.routes import Document

router = APIRouter(prefix="/api/documents/{document_id}/messages", tags=["chat"])


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=500, pattern=r"\S")


@router.post("")
def ask(document: Document, body: Question) -> dict:
    question = body.question.strip()
    answer = answer_question(document["id"], question)
    with connect() as db:
        cursor = db.execute(
            "INSERT INTO messages (document_id, question, answer) VALUES (?, ?, ?)",
            (document["id"], question, json.dumps(answer)),
        )
    return {"id": cursor.lastrowid, "question": question, "answer": answer}


@router.get("")
def history(document: Document) -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT * FROM messages WHERE document_id = ? ORDER BY id", (document["id"],)
        ).fetchall()
    return [{"id": r["id"], "question": r["question"], "answer": json.loads(r["answer"])} for r in rows]


@router.delete("", status_code=204)
def clear(document: Document) -> None:
    with connect() as db:
        db.execute("DELETE FROM messages WHERE document_id = ?", (document["id"],))
