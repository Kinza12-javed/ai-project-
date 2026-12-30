"""API route for the voice: turns one short text into sound with word and mouth timing."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.speech import service

router = APIRouter(prefix="/api/speech", tags=["speech"])


class Text(BaseModel):
    text: str = Field(min_length=1, max_length=800, pattern=r"\w")


@router.post("")
def speak(body: Text) -> dict:
    try:
        return service.speak(body.text.strip())
    except service.VoiceError as error:
        raise HTTPException(503, str(error)) from error
