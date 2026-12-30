"""FastAPI entry point: creates the app and registers the API routes."""
from contextlib import asynccontextmanager
from threading import Thread

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.game.routes import router as game_router
from app.generation import llm
from app.generation.routes import router as chat_router
from app.ingestion.routes import router as documents_router
from app.retrieval import models
from app.retrieval.routes import router as search_router
from app.speech import service as speech
from app.speech.routes import router as speech_router
from app.teacher.routes import router as teacher_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the AI models in the background, so the first upload does not have to wait."""
    Thread(target=models.warm_up, daemon=True).start()
    Thread(target=speech.warm_up, daemon=True).start()
    yield


app = FastAPI(title="VeriDoc API", version="1.0.0", lifespan=lifespan)
for router in (documents_router, search_router, chat_router, teacher_router, game_router, speech_router):
    app.include_router(router)


@app.exception_handler(llm.LLMError)
def llm_error(request: Request, error: llm.LLMError) -> JSONResponse:
    """Turn LLM problems into a clear message instead of a crash."""
    return JSONResponse({"detail": str(error)}, status_code=error.status)


@app.get("/health")
def health() -> dict:
    """Lets the frontend check that the backend is running and an LLM key is set."""
    return {"status": "ok", "llm_ready": llm.is_configured()}
