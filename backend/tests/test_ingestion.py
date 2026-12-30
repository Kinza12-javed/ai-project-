"""Tests for Milestone 2: upload, chunking, topics, errors and deletion."""
import pymupdf
import pytest

from app.ingestion import service
from app.ingestion.chunker import MAX_TOKENS, make_chunks
from app.ingestion.pdf_reader import Line
from app.ingestion.topics import find_topics
from app.retrieval import models, vector_store


def upload(client, content, name="file.pdf"):
    return client.post("/api/documents", files={"file": (name, content, "application/pdf")})


def test_upload_gives_every_chunk_a_page_and_position(document):
    chunks = service.get_chunks(document["id"])
    assert document["pages"] == 3
    assert {chunk["page"] for chunk in chunks} == {1, 2, 3}
    for chunk in chunks:
        assert chunk["lines"]
        for line in chunk["lines"]:
            x0, y0, x1, y1 = line["bbox"]
            assert x1 > x0 and y1 > y0


def test_topics_come_from_headings(document):
    from app.db import connect

    with connect() as db:
        rows = db.execute(
            "SELECT title FROM topics WHERE document_id = ? ORDER BY position", (document["id"],)
        ).fetchall()
    assert [row["title"] for row in rows] == ["1. Annual Leave", "2. Remote Work", "3. Travel Expenses"]


def test_without_headings_topics_are_page_groups():
    lines = [Line(page, "Plain text without any heading.", (0, 0, 9, 9), 11, False, 0) for page in range(1, 21)]
    topics = find_topics(lines, make_chunks(lines, models.count_tokens))
    assert topics[0] == ("Pages 1 to 3", [0, 1, 2])
    assert [index for _, members in topics for index in members] == list(range(20))


def test_chunks_fit_the_model_and_overlap():
    lines = [Line(1, f"Sentence number {i} talks about subject {i}.", (0, i, 9, i + 1), 11, False, 0) for i in range(80)]
    chunks = make_chunks(lines, models.count_tokens)
    assert len(chunks) > 1
    assert all(models.count_tokens(chunk.text) <= MAX_TOKENS for chunk in chunks)
    assert chunks[0].lines[-1] in chunks[1].lines
    assert {line["text"] for chunk in chunks for line in chunk.lines} == {line.text for line in lines}


def test_one_very_long_line_is_split():
    line = Line(1, "word " * 900, (0, 0, 9, 9), 11, False, 0)
    chunks = make_chunks([line], models.count_tokens)
    assert all(models.count_tokens(chunk.text) <= MAX_TOKENS for chunk in chunks)
    assert sum(chunk.text.split().count("word") for chunk in chunks) >= 900


def blank_pdf(with_image=False) -> bytes:
    document = pymupdf.open()
    page = document.new_page()
    if with_image:
        picture = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 50, 50), False)
        picture.clear_with(200)
        page.insert_image(page.rect, pixmap=picture)
    return document.tobytes()


@pytest.mark.parametrize(
    "content, message",
    [
        (b"", "empty"),
        (b"hello, I am a text file", "not a PDF"),
        (b"%PDF-1.7 broken", "not a valid PDF"),
        (b"%PDF-" + b"0" * (1024 * 1024 + 1), "too large"),
        (blank_pdf(), "no text"),
        (blank_pdf(with_image=True), "scanned"),
    ],
)
def test_bad_files_get_a_clear_error(client, content, message):
    before = client.get("/api/documents").json()
    response = upload(client, content)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert client.get("/api/documents").json() == before


def test_delete_removes_everything(client, document):
    id_ = document["id"]
    assert client.delete(f"/api/documents/{id_}").status_code == 204
    assert service.get_chunks(id_) == []
    assert not service.pdf_path(id_).exists()
    assert vector_store.search(id_, models.embed(["leave"])[0], 5) == []
    assert client.delete(f"/api/documents/{id_}").status_code == 404
