"""Tests for the key words and example questions, which must work without the LLM."""
import pytest

from app.generation import llm
from app.ingestion.overview import COMMON_WORDS, _runs, key_words
from tests.conftest import make_pdf


@pytest.fixture(autouse=True)
def no_llm(monkeypatch):
    def refuse(*_):
        raise AssertionError("The overview must not use the LLM")

    monkeypatch.setattr(llm, "ask", refuse)


def overview(client, document):
    response = client.get(f"/api/documents/{document['id']}/overview")
    assert response.status_code == 200, response.text
    return response.json()


def test_words_come_from_the_document(client, document):
    words = overview(client, document)["words"]
    joined = " ".join(words).lower()
    assert 10 <= len(words) <= 60 and len(set(words)) == len(words)
    assert "leave" in joined and "remote" in joined
    for word in words:
        assert not any(character.isdigit() for character in word)
        assert not set(word.lower().split()) & COMMON_WORDS


def test_two_documents_give_different_words(client, document):
    other = make_pdf([("1. Volcanoes", ["Magma rises through the crust.", "Lava cools into basalt rock."])])
    uploaded = client.post("/api/documents", files={"file": ("rocks.pdf", other, "application/pdf")}).json()
    try:
        words = set(overview(client, uploaded)["words"])
        assert "basalt" in " ".join(words)
        assert not words & set(overview(client, document)["words"])
    finally:
        client.delete(f"/api/documents/{uploaded['id']}")


def test_broken_and_common_words_are_left_out():
    assert _runs("the xkcdq photosynthesis 2024 aaaargh don't camelCase DNA") == [["photosynthesis"], ["DNA"]]


def test_questions_use_the_headings(client, document):
    assert overview(client, document)["questions"] == [
        "Tell me about Annual Leave.",
        "Explain Remote Work.",
        "What should I know about Travel Expenses?",
    ]


def test_limit_and_missing_document(client, document):
    assert len(key_words(document["id"], limit=5)) == 5
    assert client.get("/api/documents/unknown/overview").status_code == 404
