"""Turns the sample texts into PDFs, and writes the source page of every question.

Run from the veridoc folder:  backend\\.venv\\Scripts\\python evaluation\\make_samples.py
"""
import html
import io
import json
import re
from pathlib import Path

import pymupdf

# Read joined letters such as "fi" as normal letters, like the app does.
TEXT_FLAGS = pymupdf.TEXTFLAGS_TEXT & ~pymupdf.TEXT_PRESERVE_LIGATURES
FOLDER = Path(__file__).resolve().parent
STYLE = """
body { font-family: sans-serif; font-size: 11pt; line-height: 1.5; color: #1f2747; }
h1 { font-size: 22pt; } h2 { font-size: 15pt; margin-top: 14pt; } p { margin: 0 0 8pt 0; }
"""


def to_pdf(text: str) -> bytes:
    parts = []
    for block in text.strip().split("\n\n"):
        level = len(block) - len(block.lstrip("#"))
        tag = f"h{level}" if level else "p"
        parts.append(f"<{tag}>{html.escape(block.lstrip('# '))}</{tag}>")
    story = pymupdf.Story("\n".join(parts), user_css=STYLE)
    output = io.BytesIO()
    writer = pymupdf.DocumentWriter(output)
    page = pymupdf.paper_rect("a4")
    more = 1
    while more:
        device = writer.begin_page(page)
        more, _ = story.place(page + (60, 60, -60, -60))
        story.draw(device)
        writer.end_page()
    writer.close()
    return output.getvalue()


def words(text: str) -> str:
    return " " + " ".join(re.findall(r"\w+", text.lower())) + " "


def main() -> None:
    pages = {}
    for source in sorted((FOLDER / "samples").glob("*.md")):
        content = to_pdf(source.read_text(encoding="utf-8"))
        source.with_suffix(".pdf").write_bytes(content)
        with pymupdf.open(stream=content, filetype="pdf") as document:
            pages[source.stem] = [words(page.get_text(flags=TEXT_FLAGS)) for page in document]
        print(f"{source.stem}.pdf: {len(pages[source.stem])} pages")

    path = FOLDER / "questions.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for group in ("tune", "test"):
        for item in data[group]:
            item["pages"] = []
            for quote in item["evidence"]:
                found = [n for n, text in enumerate(pages[item["document"]], start=1) if words(quote) in text]
                if not found:
                    raise SystemExit(f"Evidence not found on any single page: {quote}")
                item["pages"].append(found[0])
        print(f"{group}: {len(data[group])} questions, evidence checked")
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
