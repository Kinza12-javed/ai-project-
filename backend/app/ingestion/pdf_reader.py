"""Reads a PDF: extracts lines of text with page numbers and positions."""
from dataclasses import dataclass

import pymupdf

# Write joined letters such as "fi" as normal letters, so that search finds the word.
TEXT_FLAGS = pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_LIGATURES & ~pymupdf.TEXT_PRESERVE_IMAGES


class DocumentError(Exception):
    """A problem with the uploaded file that the user can understand and fix."""


@dataclass
class Line:
    page: int  # starts at 1
    text: str
    bbox: tuple[float, float, float, float]  # x0, y0, x1, y1 in PDF points
    size: float  # largest font size, used to spot headings
    bold: bool
    block: int  # text block number on the page


def open_pdf(content: bytes) -> pymupdf.Document:
    try:
        document = pymupdf.open(stream=content, filetype="pdf")
    except Exception as error:
        raise DocumentError("This file is not a valid PDF, or it is damaged.") from error
    if document.needs_pass:
        document.close()
        raise DocumentError("This PDF is password protected. Please upload an unlocked copy.")
    return document


def read_lines(content: bytes) -> tuple[list[Line], int]:
    """Return every line of text in reading order, and the number of pages."""
    lines: list[Line] = []
    with open_pdf(content) as document:
        page_count = document.page_count
        has_images = False
        for page_index in range(page_count):
            page = document[page_index]
            has_images = has_images or bool(page.get_images())
            for block_index, block in enumerate(page.get_text("dict", flags=TEXT_FLAGS, sort=True)["blocks"]):
                for line in block.get("lines", []):
                    spans = [span for span in line["spans"] if span["text"].strip()]
                    if not spans:
                        continue
                    lines.append(
                        Line(
                            page=page_index + 1,
                            text=" ".join("".join(s["text"] for s in line["spans"]).split()),
                            bbox=tuple(round(value, 2) for value in line["bbox"]),
                            size=max(span["size"] for span in spans),
                            bold=all(span["flags"] & pymupdf.TEXT_FONT_BOLD for span in spans),
                            block=block_index,
                        )
                    )
    if sum(len(line.text) for line in lines) < 20:
        if has_images:
            raise DocumentError(
                "This looks like a scanned PDF with no readable text. Scanned PDFs are not supported yet."
            )
        raise DocumentError("This PDF has no text to read.")
    return lines, page_count
