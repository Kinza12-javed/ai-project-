"""API routes for documents: upload, list, show a page, delete."""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile

from app.config import get_settings
from app.ingestion import overview, render, service
from app.ingestion.pdf_reader import DocumentError

router = APIRouter(prefix="/api/documents", tags=["documents"])


def existing_document(document_id: str) -> dict:
    """Shared check: the document must exist."""
    document = service.get_document(document_id)
    if document is None:
        raise HTTPException(404, "This document was not found. It may have been deleted.")
    return document


Document = Annotated[dict, Depends(existing_document)]


@router.post("", status_code=201)
def upload(file: UploadFile) -> dict:
    # Read one byte past the limit: enough to detect a file that is too large.
    content = file.file.read(get_settings().max_upload_mb * 1024 * 1024 + 1)
    try:
        return service.add_document(file.filename or "document.pdf", content)
    except DocumentError as error:
        raise HTTPException(422, str(error)) from error


@router.get("")
def list_all() -> list[dict]:
    return service.list_documents()


@router.get("/{document_id}/overview")
def show_overview(document: Document) -> dict:
    """Key words for the living background and three example questions. No LLM is used."""
    return overview.get_overview(document["id"])


@router.get("/{document_id}/pages/{page}", response_class=Response)
def page_image(document: Document, page: int, chunk: str | None = None, lines: str | None = None) -> Response:
    """One page as a PNG. `chunk` and `lines` choose what to highlight."""
    if not 1 <= page <= document["pages"]:
        raise HTTPException(404, "This page does not exist.")
    boxes = render.highlight_boxes(document["id"], page, chunk, lines) if chunk else []
    return Response(render.render_page(document["id"], page, boxes), media_type="image/png")


@router.delete("/{document_id}", status_code=204)
def delete(document: Document) -> None:
    service.delete_document(document["id"])
