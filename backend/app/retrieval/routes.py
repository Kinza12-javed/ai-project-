"""API route that shows raw search results, so the four methods can be compared by hand."""
from fastapi import APIRouter, Query

from app.config import RetrievalMethod
from app.ingestion.routes import Document
from app.retrieval.search import search

router = APIRouter(prefix="/api/documents/{document_id}/search", tags=["search"])


@router.get("")
def run_search(
    document: Document,
    q: str = Query(min_length=1, max_length=500),
    method: RetrievalMethod | None = None,
) -> list[dict]:
    return [
        {"chunk_id": r.chunk["id"], "page": r.chunk["page"], "text": r.chunk["text"], "score": r.score}
        for r in search(document["id"], q, method)
    ]
