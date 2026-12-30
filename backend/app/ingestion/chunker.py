"""Splits document lines into overlapping chunks that fit the embedding model.

all-MiniLM-L6-v2 reads at most 256 tokens, so chunks are kept to 220 tokens instead of
the 300 to 500 in the plan: anything longer would be silently cut off.
A chunk never crosses a page, so each one has exactly one page number.
"""
from dataclasses import dataclass
from itertools import groupby
from typing import Callable

from app.ingestion.pdf_reader import Line

MAX_TOKENS = 220
OVERLAP_TOKENS = 40


@dataclass
class Chunk:
    page: int
    text: str
    lines: list[dict]  # [{"text", "bbox"}]


def _split_long(line: Line, count: Callable[[str], int]) -> list[Line]:
    """Cut a line that is too long for one chunk into halves until each part fits."""
    if count(line.text) <= MAX_TOKENS or len(line.text) < 2:
        return [line]
    words = line.text.split()
    if len(words) > 1:
        middle = len(words) // 2
        halves = (" ".join(words[:middle]), " ".join(words[middle:]))
    else:
        middle = len(line.text) // 2
        halves = (line.text[:middle], line.text[middle:])
    return [
        part
        for half in halves
        for part in _split_long(Line(line.page, half, line.bbox, line.size, line.bold, line.block), count)
    ]


def _make(page: int, lines: list[Line]) -> Chunk:
    return Chunk(
        page=page,
        text="\n".join(line.text for line in lines),
        lines=[{"text": line.text, "bbox": list(line.bbox)} for line in lines],
    )


def make_chunks(lines: list[Line], count: Callable[[str], int]) -> list[Chunk]:
    """Group lines into chunks. `count` returns the number of tokens in a text."""
    chunks: list[Chunk] = []
    for page, page_lines in groupby(lines, key=lambda line: line.page):
        parts = [part for line in page_lines for part in _split_long(line, count)]
        current: list[Line] = []
        sizes: list[int] = []
        for line in parts:
            size = count(line.text)
            if current and sum(sizes) + size > MAX_TOKENS:
                chunks.append(_make(page, current))
                # Keep the last few lines so that meaning is not lost at the border.
                keep = 0
                while (
                    keep < len(sizes) - 1
                    and sum(sizes[-(keep + 1):]) <= OVERLAP_TOKENS
                    and sum(sizes[-(keep + 1):]) + size <= MAX_TOKENS
                ):
                    keep += 1
                current = current[-keep:] if keep else []
                sizes = sizes[-keep:] if keep else []
            current.append(line)
            sizes.append(size)
        if current:
            chunks.append(_make(page, current))
    return chunks
