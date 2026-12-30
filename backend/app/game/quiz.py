"""Makes short multiple-choice questions for the games and removes unsupported or repeated ones."""
import json
import random
from typing import ClassVar

from pydantic import BaseModel, Field

from app.db import connect
from app.generation import llm
from app.generation.answer import supported_claims
from app.generation.sources import SOURCE_RULES, Citation, check_citations, escape, format_sources
from app.ingestion.service import get_chunks
from app.retrieval import models

ROUND_SIZE = 8
MIN_QUESTIONS = 4  # a shorter round is not a game
ENOUGH = 40  # saved questions after which no new ones are made
MAX_CHUNKS = 8  # keeps one LLM request small enough for free tiers
MAX_WORDS, MAX_LETTERS = 4, 32  # an answer must fit on a gate, a card or a balloon
SAME_QUESTION = 0.92  # cosine similarity at which two questions count as duplicates

QUIZ_PROMPT = f"""You write quiz questions for an arcade game about a document.
{SOURCE_RULES}
Write twelve multiple-choice questions about different facts, spread over all sources. For each question:
- question: one short sentence, at most 18 words, that can be understood without seeing the document
- options: exactly four different answers of similar length, with exactly one correct answer.
  Every option has at most four words and at most 30 letters, because it is painted on a moving sign
- answer_index: position of the correct answer, from 0 to 3
- explanation: one or two sentences that say why the answer is correct
- citation: the source passage that proves the answer
The wrong options must be clearly wrong according to the sources. Never use "all of the above"."""


class DraftQuestion(BaseModel):
    question: str
    options: list[str] = Field(description="Exactly four options, at most four words each")
    answer_index: int
    explanation: str
    citation: Citation


class DraftQuiz(BaseModel):
    effort: ClassVar[str] = "low"
    questions: list[DraftQuestion]


def _short(option: str) -> bool:
    return 0 < len(option.split()) <= MAX_WORDS and len(option.strip()) <= MAX_LETTERS


def _well_formed(question: DraftQuestion) -> bool:
    options = {option.strip().lower() for option in question.options}
    return (
        bool(question.question.strip() and question.explanation.strip())
        and len(question.options) == 4
        and len(options) == 4
        and all(_short(option) for option in question.options)
        and 0 <= question.answer_index < 4
    )


def _without_duplicates(questions: list[dict], existing: list[str]) -> list[dict]:
    if not questions:
        return []
    vectors = models.embed(existing + [question["question"] for question in questions])
    seen, new = vectors[: len(existing)], vectors[len(existing) :]
    kept = []
    for question, vector in zip(questions, new):
        if all(sum(a * b for a, b in zip(vector, other)) < SAME_QUESTION for other in seen):
            kept.append(question)
            seen.append(vector)
    return kept


def _choose_chunks(topics: list[dict], chunks: list[dict], saved: list[dict]) -> list[dict]:
    """Passages for new questions: topics with few questions first, one passage of each topic in turn."""
    count = {topic["id"]: sum(q["topic_id"] == topic["id"] for q in saved) for topic in topics}
    used = {question["citation"]["chunk_id"] for question in saved}
    by_id = {chunk["id"]: chunk for chunk in chunks}
    queues = []
    for topic in sorted(topics, key=lambda topic: count[topic["id"]]):
        ids = [id_ for id_ in topic["chunk_ids"] if id_ in by_id]
        queues.append(sorted(ids, key=lambda id_: id_ in used))  # passages without a question come first
    chosen: list[str] = []
    while len(chosen) < MAX_CHUNKS and any(queues):
        for queue in queues:
            if queue and len(chosen) < MAX_CHUNKS:
                id_ = queue.pop(0)
                if id_ not in chosen:
                    chosen.append(id_)
    return [chunk for chunk in chunks if chunk["id"] in chosen]


def _create(document_id: str, topics: list[dict], saved: list[dict]) -> None:
    chunks = _choose_chunks(topics, get_chunks(document_id), saved)
    known = [question["question"] for question in saved]
    avoid = "".join(f"\n- {escape(text)}" for text in known[-20:])
    prompt = format_sources(chunks) + (f"\n\nThese questions exist already. Ask about other facts:{avoid}" if avoid else "")
    draft = llm.ask(QUIZ_PROMPT, prompt, DraftQuiz)
    questions = []
    for item in draft.questions:
        citations = check_citations([item.citation], chunks)
        # A game marks answers as right or wrong, so an exact quote is required here.
        if _well_formed(item) and citations and citations[0]["exact"]:
            questions.append({
                "question": item.question.strip(), "options": [option.strip() for option in item.options],
                "answer_index": item.answer_index, "explanation": item.explanation.strip(), "citation": citations[0],
            })
    questions = _without_duplicates(questions, known)
    claims = [
        (f"Question: {q['question']} Correct answer: {q['options'][q['answer_index']]}. {q['explanation']}", [q["citation"]])
        for q in questions
    ]
    topic_of = {id_: topic["id"] for topic in reversed(topics) for id_ in topic["chunk_ids"]}
    with connect() as db:
        for question, ok in zip(questions, supported_claims(claims, chunks)):
            if not ok:
                continue
            # Models often put the right answer first, so mix the options.
            answer = question["options"][question["answer_index"]]
            options = random.sample(question["options"], 4)
            db.execute(
                "INSERT INTO questions (topic_id, question, options, answer_index, explanation, citation) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (topic_of[question["citation"]["chunk_id"]], question["question"], json.dumps(options),
                 options.index(answer), question["explanation"], json.dumps(question["citation"])),
            )


def load_questions(document_id: str) -> list[dict]:
    """All saved questions of a document with short answers, and how often each one was played."""
    with connect() as db:
        rows = db.execute(
            "SELECT q.*, (SELECT COUNT(*) FROM answers a WHERE a.question_id = q.id) AS played "
            "FROM questions q JOIN topics t ON t.id = q.topic_id WHERE t.document_id = ? ORDER BY q.id",
            (document_id,),
        ).fetchall()
    questions = [{**dict(row), "options": json.loads(row["options"]), "citation": json.loads(row["citation"])} for row in rows]
    return [question for question in questions if all(_short(option) for option in question["options"])]


def questions_for_round(document_id: str, topics: list[dict]) -> list[dict]:
    """Questions for one round: a mix of topics, least played first. New ones are made only when needed."""
    saved = load_questions(document_id)
    fresh = sum(question["played"] == 0 for question in saved)
    if len(saved) < ROUND_SIZE or (fresh < MIN_QUESTIONS and len(saved) < ENOUGH):
        try:
            _create(document_id, topics, saved)
        except llm.LLMError:
            if len(saved) < MIN_QUESTIONS:
                raise
        saved = load_questions(document_id)
    if len(saved) < MIN_QUESTIONS:
        raise llm.LLMError("I could not make enough questions that the document supports. Please try again.")

    random.shuffle(saved)
    saved.sort(key=lambda question: question["played"])
    chosen: list[dict] = []
    while len(chosen) < min(ROUND_SIZE, len(saved)):  # one question of each topic in turn
        taken = set()
        for question in saved:
            if question not in chosen and question["topic_id"] not in taken and len(chosen) < ROUND_SIZE:
                chosen.append(question)
                taken.add(question["topic_id"])
    return chosen
