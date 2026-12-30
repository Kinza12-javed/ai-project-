"""Tests for Milestone 3: all four retrieval methods."""
import pytest

from app.config import get_settings
from app.retrieval.search import METHODS, search


@pytest.mark.parametrize("method", METHODS)
def test_every_method_returns_ranked_chunks(document, method):
    results = search(document["id"], "How many days of annual leave do employees get?", method)
    assert results[0].chunk["page"] == 1
    scores = [result.score for result in results]
    assert scores == sorted(scores, reverse=True)
    ids = [result.chunk["id"] for result in results]
    assert len(ids) == len(set(ids))


def test_dense_search_understands_meaning(document):
    results = search(document["id"], "What will the firm pay for a place to sleep on a trip?", "dense")
    assert results[0].chunk["page"] == 3


def test_bm25_without_matching_words_returns_nothing(document):
    assert search(document["id"], "zebra", "bm25") == []


def test_method_can_be_changed_by_a_setting(document, monkeypatch):
    monkeypatch.setattr(get_settings(), "retrieval_method", "bm25")
    assert search(document["id"], "zebra") == []


def test_search_stays_inside_one_document(client, document):
    from tests.conftest import make_pdf

    other = client.post(
        "/api/documents",
        files={"file": ("other.pdf", make_pdf([("Leave", ["Annual leave is 99 days."])]), "application/pdf")},
    ).json()
    for method in METHODS:
        for result in search(document["id"], "annual leave", method):
            assert result.chunk["document_id"] == document["id"]
    client.delete(f"/api/documents/{other['id']}")


def test_search_route(client, document):
    url = f"/api/documents/{document['id']}/search"
    assert client.get(url, params={"q": "laptop", "method": "hybrid"}).json()[0]["page"] == 2
    assert client.get(url, params={"q": "laptop", "method": "magic"}).status_code == 422
