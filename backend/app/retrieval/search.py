"""The four retrieval methods behind one function: search(document_id, question, method)."""
import re
from dataclasses import dataclass

from rank_bm25 import BM25Plus

from app.config import RetrievalMethod, get_settings
from app.ingestion.service import get_chunks
from app.retrieval import models, vector_store

CANDIDATES = 20  # how many chunks each method hands to fusion
RERANK_CANDIDATES = 10  # re-ranking is accurate but slow on a normal laptop
RRF_K = 60  # standard constant of Reciprocal Rank Fusion

STOP_WORDS = set(
    "a an and are as at be by can do does for from has have how i in is it its of on or "
    "that the their this to was were what when where which who why will with you your".split()
)


@dataclass
class Result:
    chunk: dict
    score: float  # only comparable between results of the same method


def _words(text: str) -> list[str]:
    return [word for word in re.findall(r"\w+", text.lower()) if word not in STOP_WORDS]


def _dense(document_id: str, question: str, chunks: list[dict]) -> list[tuple[str, float]]:
    return vector_store.search(document_id, models.embed([question])[0], min(CANDIDATES, len(chunks)))


def _bm25(document_id: str, question: str, chunks: list[dict]) -> list[tuple[str, float]]:
    query = _words(question)
    corpus = [_words(chunk["text"]) for chunk in chunks]
    if not query or not any(corpus):
        return []
    scores = BM25Plus(corpus).get_scores(query)
    matches = [
        (chunk["id"], float(score))
        for chunk, words, score in zip(chunks, corpus, scores)
        if set(query) & set(words)
    ]
    return sorted(matches, key=lambda match: -match[1])[:CANDIDATES]


def _hybrid(document_id: str, question: str, chunks: list[dict]) -> list[tuple[str, float]]:
    """Reciprocal Rank Fusion: a chunk ranked high by either method rises to the top."""
    fused: dict[str, float] = {}
    for ranking in (_dense(document_id, question, chunks), _bm25(document_id, question, chunks)):
        for rank, (chunk_id, _) in enumerate(ranking, start=1):
            fused[chunk_id] = fused.get(chunk_id, 0) + 1 / (RRF_K + rank)
    return sorted(fused.items(), key=lambda item: -item[1])[:CANDIDATES]


def _hybrid_rerank(document_id: str, question: str, chunks: list[dict]) -> list[tuple[str, float]]:
    texts = {chunk["id"]: chunk["text"] for chunk in chunks}
    ids = [chunk_id for chunk_id, _ in _hybrid(document_id, question, chunks)[:RERANK_CANDIDATES]]
    scores = models.relevance(question, [texts[chunk_id] for chunk_id in ids])
    return sorted(zip(ids, scores), key=lambda item: -item[1])


METHODS = {"dense": _dense, "bm25": _bm25, "hybrid": _hybrid, "hybrid_rerank": _hybrid_rerank}


def search(
    document_id: str, question: str, method: RetrievalMethod | None = None, limit: int = 5
) -> list[Result]:
    """Return the best chunks for a question. The default method comes from the settings."""
    chunks = get_chunks(document_id)
    if not chunks:
        return []
    ranking = METHODS[method or get_settings().retrieval_method](document_id, question, chunks)
    by_id = {chunk["id"]: chunk for chunk in chunks}
    return [Result(by_id[chunk_id], score) for chunk_id, score in ranking[:limit]]
