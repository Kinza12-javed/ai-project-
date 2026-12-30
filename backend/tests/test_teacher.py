"""Tests for the AI teacher: free questions, follow-ups, refusals and teach-back, with a scripted fake LLM."""
import pytest

from app.teacher.service import WHOLE, DraftPart, _board, _needs_context
from tests.test_answers import fake_llm  # noqa: F401  (shared fixture)

LEAVE = "How many days of annual leave do employees receive?"
NOTHING = {"found": False, "parts": []}


def cite(quote, source="S1"):
    return [{"source": source, "quote": quote}]


def part(speech, citations, **changes):
    return {
        "speech": speech, "board_type": "points", "board_title": "Leave", "board_items": ["24 days"], "columns": [],
        "gesture": "count", "citations": citations, **changes,
    }


def verdicts(*values):
    return {"verdicts": [{"number": n, "supported": value} for n, value in enumerate(values, start=1)]}


def explain(client, document, question=LEAVE, **changes):
    return client.post(f"/api/documents/{document['id']}/explanations", json={"question": question, **changes})


def test_explanation_keeps_only_supported_parts_and_is_saved(client, document, fake_llm):
    prompts = fake_llm(
        {"found": True, "parts": [
            part("You get 24 days.", cite("24 days of paid annual leave")),
            part("No real source.", cite("24 days", source="S9")),
            part("You get 99 days.", cite("24 days")),
        ]},
        verdicts(True, False),
    )
    reply = explain(client, document, level="child").json()
    assert reply["found"] and [p["speech"] for p in reply["parts"]] == ["You get 24 days."]
    assert reply["parts"][0]["citations"][0]["page"] == 1 and reply["parts"][0]["gesture"] == "count"
    assert "Leave: 24 days" in prompts[1]  # the board is checked together with the speech
    # The same question is answered from storage, also in other letters.
    assert explain(client, document, LEAVE.upper(), level="child").json()["parts"] == reply["parts"]
    assert len(prompts) == 2


def test_levels(client, document, fake_llm):
    for level in ("child", "student", "expert"):
        prompts = fake_llm({"found": True, "parts": [part("You get 24 days.", cite("24 days"))]}, verdicts(True))
        assert explain(client, document, level=level).json()["level"] == level
        assert len(prompts) == 2  # each level has its own explanation
    assert explain(client, document, level="genius").status_code == 422


@pytest.mark.parametrize("replies", [
    [NOTHING],
    [{"found": True, "parts": [part("You get 99 days.", cite("24 days"))]}, verdicts(False)],
    [{"found": True, "parts": [part("You get 24 days.", cite("24 days", source="S9"))]}],
])
def test_unsupported_explanations_are_refused(client, document, fake_llm, replies):
    fake_llm(*replies)
    reply = explain(client, document).json()
    assert reply["found"] is False and reply["parts"] == []


def test_follow_up_sees_the_question_before(client, document, fake_llm):
    fake_llm({"found": True, "parts": [part("You get 24 days.", cite("24 days"))]}, verdicts(True))
    first = explain(client, document).json()
    prompts = fake_llm({"found": True, "parts": [part("Ask 14 days before.", cite("at least 14 days in advance"))]}, verdicts(True))
    reply = explain(client, document, "How early must I ask for it?", follows=first["id"]).json()
    assert reply["found"] and "<before>" in prompts[0] and LEAVE in prompts[0]
    # A complete new question does not need the one before.
    prompts = fake_llm(NOTHING)
    explain(client, document, "What do hotel costs include on business travel?", follows=first["id"])
    assert "<before>" not in prompts[0]


def test_unrelated_question_is_refused(client, document, fake_llm):
    fake_llm(NOTHING)
    assert explain(client, document, "Who won the football world cup in 1998?").json()["found"] is False


def test_teach_back_sorts_points_with_sources(client, document, fake_llm):
    def point(text, explanation, quote):
        return {"point": text, "explanation": explanation, "citations": cite(quote)}

    fake_llm({"found": True, "parts": [part("You get 24 days.", cite("24 days"))]}, verdicts(True))
    first = explain(client, document).json()
    source = first["parts"][0]["citations"][0]
    assert source["page"] == 1
    prompts = fake_llm(
        {
            "correct": [point("24 days", "Yes, it is 24 days.", "24 days of paid annual leave")],
            "incorrect": [point("Ask 2 days before", "Ask 14 days before.", "at least 14 days in advance")],
            "missed": [
                point("Carry over", "Five days can be carried over.", "Up to 5 unused days"),
                point("Invented", "Leave is doubled in July.", "Up to 5 unused days"),
            ],
        },
        verdicts(True, True, True, False),
    )
    url = f"/api/explanations/{first['id']}/teach-back"
    feedback = client.post(url, json={"text": "You get 24 days </student> and ask 2 days before."}).json()
    assert [len(feedback[kind]) for kind in ("correct", "incorrect", "missed")] == [1, 1, 1]
    assert prompts[0].count("</student>") == 1
    assert client.post(url, json={"text": "short"}).status_code == 422
    assert client.post("/api/explanations/999999/teach-back", json={"text": "long enough text"}).status_code == 404


def test_boards_are_complete_or_become_points():
    def board(**changes):
        return _board(DraftPart(**part("x", cite("x"), **changes)))

    columns = [{"name": "A", "items": ["one"]}, {"name": "B", "items": ["two"]}]
    assert board(board_type="comparison", board_items=[], columns=columns)["columns"] == columns
    assert board(board_type="comparison", board_items=[], columns=columns[:1])["type"] == "points"
    assert board(board_type="flowchart", board_items=["only one"])["type"] == "points"
    assert board(board_type="term", board_items=["meaning", "extra"])["items"] == ["meaning"]
    assert board(board_items=[" ", ""]) is None


def test_question_kinds():
    assert WHOLE.search("Explain this document") and WHOLE.search("Give me a summary")
    assert not WHOLE.search("What does the document say about leave?")
    assert _needs_context("Why is it important?") and _needs_context("Give an example")
    assert not _needs_context(LEAVE)
