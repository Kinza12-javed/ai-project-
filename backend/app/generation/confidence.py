"""Confidence level from two signals: retrieval relevance and the support check."""
from app.config import get_settings


def confidence_level(relevance: float, quotes_exact: bool, dropped: bool) -> str:
    """
    relevance     best cross-encoder score (0 to 1) among the cited chunks
    quotes_exact  every citation quotes the document word for word
    dropped       part of the first answer was removed because it was not supported
    """
    settings = get_settings()
    if relevance < settings.confidence_medium:
        return "low"
    if relevance >= settings.confidence_high and quotes_exact and not dropped:
        return "high"
    return "medium"
