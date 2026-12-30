"""Loads the local AI models once and shares them: embeddings and re-ranking."""
from functools import lru_cache
from threading import Lock

import app.config  # noqa: F401  (sets the model folder before the libraries load)

EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
RERANK_MODEL = "cross-encoder/ms-marco-MiniLM-L-6-v2"
_lock = Lock()


def _load(model_class, name: str):
    """Use the downloaded copy when there is one, so the app also starts offline."""
    try:
        return model_class(name, device="cpu", local_files_only=True)
    except (OSError, ValueError):
        return model_class(name, device="cpu")


@lru_cache
def _embedder():
    from sentence_transformers import SentenceTransformer

    return _load(SentenceTransformer, EMBEDDING_MODEL)


@lru_cache
def _reranker():
    from sentence_transformers import CrossEncoder

    return _load(CrossEncoder, RERANK_MODEL)


def warm_up() -> None:
    """Load both models now instead of on first use."""
    embed(["ready"])
    relevance("ready", ["ready"])


def count_tokens(text: str) -> int:
    with _lock:
        return len(_embedder().tokenizer.encode(text, add_special_tokens=False, verbose=False))


def embed(texts: list[str]) -> list[list[float]]:
    with _lock:
        return _embedder().encode(texts, batch_size=16, normalize_embeddings=True).tolist()


def relevance(question: str, texts: list[str]) -> list[float]:
    """Cross-encoder relevance of each text to the question, from 0 to 1."""
    if not texts:
        return []
    import torch

    with _lock:
        scores = _reranker().predict(
            [(question, text) for text in texts], batch_size=16, activation_fn=torch.nn.Sigmoid()
        )
    return [float(score) for score in scores]
