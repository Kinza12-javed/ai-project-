"""Tests for the game rules: question checks, rounds, lives, streaks, scores and weak topics."""
import pytest

from app.db import connect
from app.game.service import points
from app.generation import llm
from app.teacher.topics import list_topics
from tests.test_answers import fake_llm  # noqa: F401  (shared fixture)
from tests.test_teacher import verdicts

FACTS = [
    ("How many days of paid leave are given each year?", "24 days", "24 days of paid annual leave"),
    ("How early must a leave request be submitted?", "14 days before", "at least 14 days in advance"),
    ("What happens to unused leave?", "Five days carry over", "Up to 5 unused days may be carried over"),
    ("Who receives paid annual leave?", "Full-time employees", "Full-time employees receive"),
]


def question(text, answer, quote, **changes):
    return {
        "question": text, "options": [answer, "Wrong one", "Wrong two", "Wrong three"], "answer_index": 0,
        "explanation": "The document says so.", "citation": {"source": "S1", "quote": quote}, **changes,
    }


def start(client, document, game="drive"):
    return client.post(f"/api/documents/{document['id']}/rounds", json={"game": game})


@pytest.fixture
def round_(client, document, fake_llm):
    fake_llm({"questions": [question(*fact) for fact in FACTS]}, verdicts(True, True, True, True))
    return start(client, document).json()


def right_option(question_id):
    with connect() as db:
        return db.execute("SELECT answer_index FROM questions WHERE id = ?", (question_id,)).fetchone()[0]


def play(client, state, moves=None):
    """Play until the end. `moves` tells for each question if the answer is right; the rest are right."""
    results, moves = [], list(moves or [])
    while state["status"] == "playing":
        id_ = state["question"]["id"]
        right = right_option(id_)
        move = moves.pop(0) if moves else True
        option = right if move is True else None if move is None else (right + 1) % 4
        result = client.post(f"/api/rounds/{state['id']}/answers", json={"question_id": id_, "option": option}).json()
        results.append(result)
        state = result["round"]
    return state, results


def test_round_can_be_won_with_a_streak(client, document, round_):
    assert round_["lives"] == 3 and round_["total"] == 4 and round_["number"] == 1
    assert "answer_index" not in round_["question"] and len(round_["question"]["options"]) == 4
    state, results = play(client, round_)
    assert state["status"] == "won" and state["question"] is None
    assert state["score"] == 100 + 120 + 140 + 160
    summary = results[-1]["summary"]
    assert summary["new_best"] and summary["right"] == 4 and summary["wrong"] == [] and summary["weak_topics"] == []
    assert client.get(f"/api/documents/{document['id']}/scores").json() == {"drive": 520, "catch": 0, "archer": 0}


def test_round_can_be_lost_and_shows_weak_topics(client, round_):
    state, results = play(client, round_, [False, None, False])
    assert state["status"] == "lost" and state["lives"] == 0 and state["score"] == 0
    assert results[0]["citation"]["page"] == 1 and results[0]["citation"]["exact"]
    assert results[0]["summary"] is None
    summary = results[-1]["summary"]
    assert len(summary["wrong"]) == 3 and summary["wrong"][1]["chosen"] is None and not summary["new_best"]
    assert summary["weak_topics"][0]["title"] == "1. Annual Leave" and summary["weak_topics"][0]["correct"] == 0


def test_a_wrong_answer_ends_the_streak(client, round_):
    _, results = play(client, round_, [True, True, False, True])
    assert [result["points"] for result in results] == [100, 120, 0, 100]
    assert points(50) == 200


def test_an_answer_counts_only_once(client, round_):
    body = {"question_id": round_["question"]["id"], "option": 0}
    url = f"/api/rounds/{round_['id']}/answers"
    assert client.post(url, json=body).status_code == 200
    assert client.post(url, json=body).status_code == 409
    assert client.post("/api/rounds/99999/answers", json=body).status_code == 409


def test_bad_long_and_repeated_questions_are_removed(client, document, fake_llm):
    good = [question(*fact) for fact in FACTS]
    bad = [
        question(*FACTS[0]),  # duplicate
        question("Is there free coffee?", "Yes", "free coffee for everyone"),  # quote not in document
        question("Same options?", "Wrong one", "24 days"),  # two equal options
        question("Bad index?", "24 days", "24 days", answer_index=7),
        question("Too long?", "An answer with far too many words", "24 days"),  # does not fit on a sign
    ]
    prompts = fake_llm({"questions": good + bad}, verdicts(True, True, True, True))
    assert start(client, document).status_code == 201
    assert prompts[1].count("<claim ") == 4  # only the well-formed ones reach the support check
    with connect() as db:
        saved = db.execute(
            "SELECT question FROM questions q JOIN topics t ON t.id = q.topic_id WHERE t.document_id = ? ORDER BY q.id",
            (document["id"],),
        ).fetchall()
    assert [row["question"] for row in saved] == [fact[0] for fact in FACTS]


def test_saved_questions_are_used_when_the_ai_is_not_available(client, document, round_, monkeypatch):
    def limit(*args):
        raise llm.LLMError("The free limit of the AI service is reached.")

    monkeypatch.setattr(llm, "ask", limit)
    again = start(client, document, "archer")
    assert again.status_code == 201 and again.json()["total"] == 4


def test_new_document_without_ai_gives_the_reason(client, document, monkeypatch):
    def limit(*args):
        raise llm.LLMError("The free limit of the AI service is reached.")

    monkeypatch.setattr(llm, "ask", limit)
    assert "limit" in start(client, document).json()["detail"]


def test_questions_belong_to_the_topic_of_their_source(client, document, round_):
    titles = {topic["id"]: topic["title"] for topic in list_topics(document["id"])}
    with connect() as db:
        ids = {row[0] for row in db.execute("SELECT topic_id FROM questions")}
    assert {titles[id_] for id_ in ids if id_ in titles} == {"1. Annual Leave"}


def test_unknown_game_is_rejected(client, document):
    assert start(client, document, "boss").status_code == 422
