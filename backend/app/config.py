"""Application settings, read from the .env file in the project root."""
import os
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Keep downloaded AI models inside the project. Must be set before they are imported.
os.environ.setdefault("HF_HOME", str(PROJECT_ROOT / ".cache" / "huggingface"))
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

RetrievalMethod = Literal["dense", "bm25", "hybrid", "hybrid_rerank"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env", extra="ignore", env_ignore_empty=True
    )

    llm_provider: Literal["gemini", "groq"] = "gemini"
    llm_api_key: str = ""
    llm_model: str = ""
    data_dir: Path = Path("backend/data")
    max_upload_mb: int = 20
    voice: str = "en_US-hfc_female-medium"  # a Piper voice, or "off" to use the voice of the browser
    retrieval_method: RetrievalMethod = "hybrid_rerank"
    # Re-ranker relevance (0 to 1) needed for each confidence level. These three values
    # were chosen by evaluation/run_evaluation.py on the tuning questions.
    confidence_high: float = 0.3572
    confidence_medium: float = 0.0076
    # Below this relevance the question is refused without asking the LLM.
    refuse_below: float = 0.00019

    @property
    def data_path(self) -> Path:
        """Absolute data folder; relative values are resolved from the project root."""
        return self.data_dir if self.data_dir.is_absolute() else PROJECT_ROOT / self.data_dir


@lru_cache
def get_settings() -> Settings:
    return Settings()
