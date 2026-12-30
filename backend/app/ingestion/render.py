"""Draws a PDF page as an image, with the source lines of a chunk highlighted."""
import re

import pymupdf

from app.ingestion.service import get_chunks, pdf_path

HIGHLIGHT = (1.0, 0.82, 0.4)  # the marigold of the app, #FFD166
SCALE = 2  # sharp enough to zoom in


def highlight_boxes(document_id: str, page: int, chunk_id: str, lines: str | None) -> list[list[float]]:
    """Positions of the chunk's lines ("first-last"), or of the whole chunk."""
    chunk = next((c for c in get_chunks(document_id) if c["id"] == chunk_id and c["page"] == page), None)
    if chunk is None:
        return []
    first, last = 0, len(chunk["lines"]) - 1
    if lines and (match := re.fullmatch(r"(\d+)-(\d+)", lines)):
        first, last = int(match[1]), int(match[2])
    return [line["bbox"] for line in chunk["lines"][first : last + 1]]


def render_page(document_id: str, page: int, boxes: list[list[float]]) -> bytes:
    """Return the page (starting at 1) as PNG bytes."""
    with pymupdf.open(pdf_path(document_id)) as document:
        pdf_page = document[page - 1]
        if boxes:
            # A highlight annotation is see-through, so the text stays readable.
            mark = pdf_page.add_highlight_annot([pymupdf.Rect(box) for box in boxes])
            mark.set_colors(stroke=HIGHLIGHT)
            mark.update()
        return pdf_page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE)).tobytes("png")
