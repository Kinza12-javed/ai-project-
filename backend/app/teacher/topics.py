"""Reads the topics of a document. The games use them to mix questions and to find weak topics."""
import json

from app.db import connect


def list_topics(document_id: str) -> list[dict]:
    with connect() as db:
        rows = db.execute(
            "SELECT * FROM topics WHERE document_id = ? ORDER BY position", (document_id,)
        ).fetchall()
    return [{**dict(row), "chunk_ids": json.loads(row["chunk_ids"])} for row in rows]
