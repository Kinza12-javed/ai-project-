"""Game rules shared by all three games: rounds, lives, streaks, scores and weak topics."""
import json
from typing import Literal

from app.db import connect
from app.game.quiz import questions_for_round
from app.teacher.topics import list_topics

Game = Literal["drive", "catch", "archer"]
LIVES = 3
POINTS = 100
STREAK_BONUS = 20  # more for every right answer in a row
MAX_BONUS = 100
RECENT = 8  # answers of a topic that count for the weak topics


class GameError(Exception):
    """A move that the rules do not allow."""


def points(streak: int) -> int:
    """Points for a right answer; `streak` includes this answer."""
    return POINTS + min(MAX_BONUS, STREAK_BONUS * (streak - 1))


def start_round(document_id: str, game: Game) -> dict:
    questions = questions_for_round(document_id, list_topics(document_id))
    with connect() as db:
        cursor = db.execute(
            "INSERT INTO rounds (document_id, game, question_ids, lives) VALUES (?, ?, ?, ?)",
            (document_id, game, json.dumps([question["id"] for question in questions]), LIVES),
        )
        return _state(db, cursor.lastrowid)


def _state(db, round_id: int) -> dict:
    """What the player may see. The correct answer of an open question is never included."""
    row = db.execute("SELECT * FROM rounds WHERE id = ?", (round_id,)).fetchone()
    if row is None:
        raise GameError("This round was not found. Its document may have been deleted.")
    ids = json.loads(row["question_ids"])
    answered = db.execute("SELECT COUNT(*) FROM answers WHERE round_id = ?", (round_id,)).fetchone()[0]
    question = None
    if row["status"] == "playing":
        found = db.execute("SELECT id, question, options FROM questions WHERE id = ?", (ids[answered],)).fetchone()
        question = {**dict(found), "options": json.loads(found["options"])}
    keys = ("id", "game", "lives", "score", "streak", "status")
    return {**{key: row[key] for key in keys}, "number": answered + 1, "total": len(ids), "question": question}


def answer(round_id: int, question_id: int, option: int | None) -> dict:
    """Mark one answer and return the result with the new state. None means that no answer was chosen in time."""
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")  # two quick moves must not both count
        state = _state(db, round_id)
        if state["question"] is None or state["question"]["id"] != question_id:
            raise GameError("This question is already answered.")
        row = db.execute("SELECT * FROM questions WHERE id = ?", (question_id,)).fetchone()
        correct = option == row["answer_index"]
        streak = state["streak"] + 1 if correct else 0
        earned = points(streak) if correct else 0
        lives = state["lives"] - (not correct)
        status = "lost" if lives == 0 else "won" if state["number"] == state["total"] else "playing"
        db.execute(
            "UPDATE rounds SET lives = ?, score = score + ?, streak = ?, status = ? WHERE id = ?",
            (lives, earned, streak, status, round_id),
        )
        db.execute(
            "INSERT INTO answers (round_id, topic_id, question_id, option, correct) VALUES (?, ?, ?, ?, ?)",
            (round_id, row["topic_id"], question_id, option, int(correct)),
        )
        return {
            "correct": correct,
            "answer_index": row["answer_index"],
            "explanation": row["explanation"],
            "citation": json.loads(row["citation"]),
            "points": earned,
            "round": _state(db, round_id),
            "summary": None if status == "playing" else _summary(db, round_id),
        }


def _summary(db, round_id: int) -> dict:
    """The end screen: best score, wrong questions and the topics to learn again."""
    row = db.execute("SELECT * FROM rounds WHERE id = ?", (round_id,)).fetchone()
    before = db.execute(
        "SELECT COALESCE(MAX(score), 0) FROM rounds WHERE document_id = ? AND game = ? AND id != ?",
        (row["document_id"], row["game"], round_id),
    ).fetchone()[0]
    given = db.execute(
        "SELECT a.option, a.correct, a.topic_id, t.title, q.* FROM answers a JOIN questions q ON q.id = a.question_id "
        "JOIN topics t ON t.id = a.topic_id WHERE a.round_id = ? ORDER BY a.id", (round_id,),
    ).fetchall()
    wrong = []
    for item in given:
        if not item["correct"]:
            options = json.loads(item["options"])
            wrong.append({
                "question": item["question"], "chosen": None if item["option"] is None else options[item["option"]],
                "answer": options[item["answer_index"]], "citation": json.loads(item["citation"]),
            })
    weak = []
    for topic_id, title in {item["topic_id"]: item["title"] for item in given if not item["correct"]}.items():
        recent = [r[0] for r in db.execute(
            "SELECT correct FROM answers WHERE topic_id = ? ORDER BY id DESC LIMIT ?", (topic_id, RECENT)
        )]
        weak.append({"id": topic_id, "title": title, "correct": sum(recent), "answered": len(recent)})
    weak.sort(key=lambda topic: topic["correct"] / topic["answered"])
    return {
        "score": row["score"], "best": max(before, row["score"]), "new_best": row["score"] > before,
        "right": sum(item["correct"] for item in given), "answered": len(given), "wrong": wrong, "weak_topics": weak[:3],
    }


def best_scores(document_id: str) -> dict[str, int]:
    """The best score of each game for this document."""
    with connect() as db:
        rows = db.execute("SELECT game, MAX(score) FROM rounds WHERE document_id = ? GROUP BY game", (document_id,)).fetchall()
    return {"drive": 0, "catch": 0, "archer": 0, **{row[0]: row[1] for row in rows}}
