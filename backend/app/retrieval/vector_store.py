"""ChromaDB storage for chunk embeddings."""
from functools import lru_cache

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.config import get_settings


@lru_cache
def _client(path: str):
    return chromadb.PersistentClient(path=path, settings=ChromaSettings(anonymized_telemetry=False))


def _collection():
    folder = get_settings().data_path / "chroma"
    folder.mkdir(parents=True, exist_ok=True)
    return _client(str(folder)).get_or_create_collection(
        "chunks", configuration={"hnsw": {"space": "cosine"}}, embedding_function=None
    )


def add(document_id: str, chunk_ids: list[str], vectors: list[list[float]]) -> None:
    collection = _collection()
    for start in range(0, len(chunk_ids), 1000):
        ids = chunk_ids[start : start + 1000]
        collection.add(
            ids=ids,
            embeddings=vectors[start : start + 1000],
            metadatas=[{"document_id": document_id}] * len(ids),
        )


def search(document_id: str, vector: list[float], limit: int) -> list[tuple[str, float]]:
    """Return (chunk id, cosine similarity), best first."""
    result = _collection().query(
        query_embeddings=[vector],
        n_results=limit,
        where={"document_id": document_id},
        include=["distances"],
    )
    return [(id_, 1 - distance) for id_, distance in zip(result["ids"][0], result["distances"][0])]


def delete(document_id: str) -> None:
    _collection().delete(where={"document_id": document_id})
