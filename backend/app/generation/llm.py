"""LLM client: sends a prompt to Gemini or Groq and returns a checked, structured reply."""
import time
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.config import get_settings

Reply = TypeVar("Reply", bound=BaseModel)

DEFAULT_MODELS = {"gemini": "gemini-3.5-flash-lite", "groq": "openai/gpt-oss-20b"}
ATTEMPTS = 3
MAX_WAIT = 20  # seconds
# Groq stops after 2048 tokens by default. Its reasoning counts too, so a long reply was cut off.
MAX_REPLY = 4096
# Special spaces and hyphens that some models write. They look wrong on the page and disturb the voice.
PLAIN = str.maketrans({"\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u2010": "-", "\u2011": "-"})


class LLMError(Exception):
    """The LLM could not be used. The message is safe to show to the user."""

    status = 502


class LLMNotConfigured(LLMError):
    status = 503


def is_configured() -> bool:
    return bool(get_settings().llm_api_key.strip())


def _schema(model: type[BaseModel]) -> dict:
    """JSON schema in the simple, strict form that both providers accept."""
    full = model.model_json_schema()
    definitions = full.pop("$defs", {})

    def simplify(node):
        if isinstance(node, list):
            return [simplify(item) for item in node]
        if not isinstance(node, dict):
            return node
        if "$ref" in node:
            return simplify(definitions[node["$ref"].split("/")[-1]])
        node = {
            key: {name: simplify(value) for name, value in item.items()} if key == "properties" else simplify(item)
            for key, item in node.items()
            if key not in ("title", "default")
        }
        if node.get("type") == "object":
            node["required"] = list(node["properties"])
            node["additionalProperties"] = False
        return node

    return simplify(full)


def _request(system: str, prompt: str, schema: dict, effort: str | None = None) -> tuple[str, dict, dict]:
    """Build (url, headers, body) for the provider chosen in .env."""
    settings = get_settings()
    key = settings.llm_api_key.strip()
    model = settings.llm_model.strip() or DEFAULT_MODELS[settings.llm_provider]
    if settings.llm_provider == "gemini":
        return (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            {"x-goog-api-key": key},
            {
                "systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema": schema},
            },
        )
    return (
        "https://api.groq.com/openai/v1/chat/completions",
        {"Authorization": f"Bearer {key}"},
        {
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "reply", "strict": True, "schema": schema},
            },
            "max_completion_tokens": MAX_REPLY,
            **({"reasoning_effort": effort} if effort and "gpt-oss" in model else {}),
        },
    )


def _reply_text(data: dict) -> str:
    if "candidates" in data:
        parts = data["candidates"][0]["content"]["parts"]
        return "".join(part.get("text", "") for part in parts if not part.get("thought"))
    return data["choices"][0]["message"]["content"]


def _wait_time(response: httpx.Response, attempt: int) -> float:
    try:
        return float(response.headers["retry-after"])
    except (KeyError, ValueError):
        return 2.0 * 2**attempt


def ask(system: str, prompt: str, reply_type: type[Reply]) -> Reply:
    """Ask the LLM and return its reply as `reply_type`. Raises LLMError on failure.

    A reply type with `effort = "low"` leaves more of the reply for the text and less for reasoning."""
    if not is_configured():
        raise LLMNotConfigured("No LLM API key yet. Add LLM_API_KEY to the .env file and restart the backend.")
    url, headers, body = _request(system, prompt, _schema(reply_type), getattr(reply_type, "effort", None))
    problem = LLMError("The AI service did not give a usable reply. Please try again.")
    for attempt in range(ATTEMPTS):
        last = attempt == ATTEMPTS - 1
        try:
            response = httpx.post(url, headers=headers, json=body, timeout=90)
        except httpx.HTTPError:
            problem = LLMError("Cannot reach the AI service. Check your internet connection.")
            if not last:
                time.sleep(1 + attempt)
            continue
        if response.status_code in (401, 403) or "API_KEY_INVALID" in response.text:
            raise LLMError("The AI service rejected the API key. Check LLM_API_KEY in the .env file.")
        if response.status_code == 404:
            raise LLMError("The AI model was not found. Check LLM_MODEL in the .env file.")
        if response.status_code == 429 or response.status_code >= 500:
            busy = response.status_code == 429
            problem = LLMError(
                "The free limit of the AI service is reached. Wait a minute and try again."
                if busy else "The AI service has a problem right now. Please try again."
            )
            wait = _wait_time(response, attempt)
            if wait > MAX_WAIT:
                break
            if not last:
                time.sleep(wait)
            continue
        if response.status_code == 400 and "json_validate_failed" in response.text:
            continue  # Groq reports an incomplete reply of the model in this way.
        if response.status_code != 200:
            raise LLMError(f"The AI service refused the request (code {response.status_code}).")
        try:
            return reply_type.model_validate_json(_reply_text(response.json()).translate(PLAIN))
        except (ValidationError, ValueError, KeyError, IndexError, TypeError):
            continue  # An incomplete reply: ask again.
    raise problem
