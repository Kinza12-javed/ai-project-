"""Finds the topics of a document from its headings, or from page groups if it has none."""
import re
from collections import Counter
from dataclasses import replace

from app.ingestion.chunker import Chunk
from app.ingestion.pdf_reader import Line

MAX_TOPICS = 12
MIN_TOPICS = 2


def _is_heading(line: Line, body_size: float) -> bool:
    text = line.text
    if not 3 <= len(text) <= 90 or len(text.split()) > 12 or not re.search(r"[A-Za-z]{3}", text):
        return False
    if text.endswith((".", ",", ";", ":")):
        return False
    numbered = re.match(r"^(chapter|section|unit|part)?\s*\d+(\.\d+)*[.):]?\s+[A-Z]", text, re.I)
    return line.size >= body_size * 1.12 or (line.bold and (bool(numbered) or line.size >= body_size))


def _join_wrapped(headings: list[Line]) -> list[Line]:
    """A long heading can fill two lines. Join them, keeping the position of the first line."""
    joined: list[Line] = []
    previous = None
    for line in headings:
        if previous and (line.page, line.block, line.size) == (previous.page, previous.block, previous.size):
            joined[-1] = replace(joined[-1], text=f"{joined[-1].text} {line.text}")
        else:
            joined.append(line)
        previous = line
    return joined


def find_topics(lines: list[Line], chunks: list[Chunk]) -> list[tuple[str, list[int]]]:
    """Return (title, chunk indexes) for each topic, in document order."""
    weights = Counter()
    for line in lines:
        weights[round(line.size, 1)] += len(line.text)
    body_size = weights.most_common(1)[0][0]

    headings = _join_wrapped([line for line in lines if _is_heading(line, body_size)])
    # Running headers repeat on many pages and are not topics.
    repeats = Counter(line.text for line in headings)
    headings = [line for line in headings if repeats[line.text] == 1]
    # The document title is the only line of its (largest) size on page 1.
    if len(headings) > MIN_TOPICS:
        largest = max(line.size for line in headings)
        top = [line for line in headings if line.size == largest]
        if len(top) == 1 and top[0].page == 1:
            headings.remove(top[0])
    # With too many headings, keep only the larger sizes.
    for size in sorted({round(line.size, 1) for line in headings}):
        if len(headings) <= MAX_TOPICS:
            break
        larger = [line for line in headings if round(line.size, 1) > size]
        if len(larger) < MIN_TOPICS:
            break
        headings = larger

    if len(headings) >= MIN_TOPICS:
        topics = _group_by_headings(headings, chunks)
        if len(topics) >= MIN_TOPICS:
            return _merge(topics)
    return _group_by_pages(chunks)


def _group_by_headings(headings: list[Line], chunks: list[Chunk]) -> list[tuple[str, list[int]]]:
    """A chunk belongs to every heading whose section overlaps it."""
    starts: dict[int, list[Line]] = {}
    remaining = list(headings)
    for index, chunk in enumerate(chunks):
        positions = [tuple(line["bbox"]) for line in chunk.lines]
        for heading in list(remaining):
            if heading.page == chunk.page and tuple(heading.bbox) in positions:
                starts.setdefault(index, []).append(heading)
                remaining.remove(heading)
    topics: list[tuple[str, list[int]]] = []
    for index, chunk in enumerate(chunks):
        new = starts.get(index, [])
        if topics and (not new or tuple(chunk.lines[0]["bbox"]) != tuple(new[0].bbox)):
            topics[-1][1].append(index)
        topics.extend((heading.text, [index]) for heading in new)
    return topics


def _merge(topics: list[tuple[str, list[int]]]) -> list[tuple[str, list[int]]]:
    """Join neighbours when a document still has more topics than fit on the screen."""
    step = -(-len(topics) // MAX_TOPICS)
    merged = []
    for start in range(0, len(topics), step):
        group = topics[start : start + step]
        title = group[0][0] if len(group) == 1 else f"{group[0][0]} to {group[-1][0]}"
        merged.append((title, sorted({index for _, members in group for index in members})))
    return merged


def _group_by_pages(chunks: list[Chunk]) -> list[tuple[str, list[int]]]:
    pages = sorted({chunk.page for chunk in chunks})
    step = max(1, -(-len(pages) // 8))
    topics = []
    for start in range(0, len(pages), step):
        group = pages[start : start + step]
        label = f"Page {group[0]}" if len(group) == 1 else f"Pages {group[0]} to {group[-1]}"
        topics.append((label, [i for i, chunk in enumerate(chunks) if chunk.page in group]))
    return topics
