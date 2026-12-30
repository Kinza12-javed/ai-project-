"""Document service: save an uploaded PDF, index it, list documents and delete them."""
import json
import uuid
from pathlib import Path

from app.config import get_settings
from app.db import connect
from app.ingestion.chunker import make_chunks
from app.ingestion.pdf_reader import DocumentError, read_lines
from app.ingestion.topics import find_topics
from app.retrieval import models, vector_store


def pdf_path(document_id: str) -> Path:
    return get_settings().data_path / "pdfs" / f"{document_id}.pdf"


def add_document(name: str, content: bytes) -> dict:
    """Check, read, chunk and index a PDF. Nothing is kept if any step fails."""
    limit = get_settings().max_upload_mb
    if not content:
        raise DocumentError("This file is empty.")
    if len(content) > limit * 1024 * 1024:
        raise DocumentError(f"This file is too large. The limit is {limit} MB.")
    if b"%PDF-" not in content[:1024]:
        raise DocumentError("This is not a PDF file. Please upload a PDF.")

    lines, pages = read_lines(content)
    chunks = make_chunks(lines, models.count_tokens)

    document_id = uuid.uuid4().hex[:12]
    path = pdf_path(document_id)
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        path.write_bytes(content)
        ids = [f"{document_id}-{index}" for index in range(len(chunks))]
        vector_store.add(document_id, ids, models.embed([chunk.text for chunk in chunks]))
        with connect() as db:
            db.execute(
                "INSERT INTO documents (id, name, pages) VALUES (?, ?, ?)", (document_id, name, pages)
            )
            db.executemany(
                "INSERT INTO chunks (id, document_id, position, page, text, lines) VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (id_, document_id, index, chunk.page, chunk.text, json.dumps(chunk.lines))
                    for index, (id_, chunk) in enumerate(zip(ids, chunks))
                ],
            )
            db.executemany(
                "INSERT INTO topics (document_id, position, title, chunk_ids) VALUES (?, ?, ?, ?)",
                [
                    (document_id, index, title, json.dumps([ids[i] for i in members]))
                    for index, (title, members) in enumerate(find_topics(lines, chunks))
                ],
            )
    except Exception:
        vector_store.delete(document_id)
        path.unlink(missing_ok=True)
        raise
    return get_document(document_id)


def list_documents() -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT d.*, (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunks "
            "FROM documents d ORDER BY d.created_at DESC, d.rowid DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def get_document(document_id: str) -> dict | None:
    return next((doc for doc in list_documents() if doc["id"] == document_id), None)


def get_chunks(document_id: str) -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT * FROM chunks WHERE document_id = ? ORDER BY position", (document_id,)
        ).fetchall()
    return [{**dict(row), "lines": json.loads(row["lines"])} for row in rows]


def delete_document(document_id: str) -> None:
    """Remove the document everywhere: vectors, database rows and the PDF file."""
    vector_store.delete(document_id)
    with connect() as db:
        db.execute("DELETE FROM documents WHERE id = ?", (document_id,))
    pdf_path(document_id).unlink(missing_ok=True)
