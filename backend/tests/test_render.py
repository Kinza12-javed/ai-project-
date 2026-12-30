"""Tests for Milestone 5: the right lines are highlighted on the right page."""
import pymupdf

from app.generation.sources import Citation, check_citations
from app.ingestion import service
from app.ingestion.render import SCALE


def yellow_rows(png: bytes) -> list[float]:
    """Vertical positions (in PDF points) of highlighted pixels."""
    picture = pymupdf.Pixmap(png)
    rows = set()
    for y in range(picture.height):
        for x in range(0, picture.width, 4):
            red, green, blue = picture.pixel(x, y)[:3]
            if red > 240 and green > 225 and blue < 200:
                rows.add(y / SCALE)
                break
    return sorted(rows)


def test_citation_highlights_only_its_own_line(client, document):
    chunks = service.get_chunks(document["id"])
    quote = "three days per week"
    page_two = next(chunk for chunk in chunks if chunk["page"] == 2)
    label = f"S{chunks.index(page_two) + 1}"
    [citation] = check_citations([Citation(source=label, quote=quote)], chunks)
    assert citation["page"] == 2

    url = f"/api/documents/{document['id']}/pages/2"
    params = {"chunk": citation["chunk_id"], "lines": citation["lines"]}
    rows = yellow_rows(client.get(url, params=params).content)
    with pymupdf.open(service.pdf_path(document["id"])) as pdf:
        [target] = pdf[1].search_for(quote)
    assert rows and abs(rows[0] - target.y0) < 4 and abs(rows[-1] - target.y1) < 4

    assert yellow_rows(client.get(url).content) == []


def test_page_limits_and_wrong_page(client, document):
    base = f"/api/documents/{document['id']}/pages"
    assert client.get(f"{base}/0").status_code == 404
    assert client.get(f"{base}/4").status_code == 404
    chunk = next(c for c in service.get_chunks(document["id"]) if c["page"] == 1)
    assert yellow_rows(client.get(f"{base}/2", params={"chunk": chunk["id"]}).content) == []
