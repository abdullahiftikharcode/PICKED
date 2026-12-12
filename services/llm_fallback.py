"""Model fallback for PICKED's Python stages.

Free-tier Gemini quotas are per model, so when one model is out of quota (HTTP 429),
retired (404) or overloaded (503), the next model in the chain usually still answers.
Keep DEFAULT_GEMINI_FALLBACKS in step with app/packages/services/src/llm/modelFallback.ts.
"""

from __future__ import annotations

import os
import sys
from typing import Awaitable, Callable, TypeVar

from openai import OpenAI

T = TypeVar("T")

DEFAULT_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_FALLBACKS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.7-flash",
    "gemini-3.8-flash",
    "gemini-flash-latest",
]
MODEL_UNAVAILABLE_STATUS = {404, 429, 503}

# Models that failed with one of those statuses during this process.
_unavailable: set[str] = set()


class ModelUnavailable(Exception):
    """Raise from a fallback call when a model can't answer and the next one should be tried."""

    def __init__(self, status_code: int, detail: str = "") -> None:
        super().__init__(detail or f"HTTP {status_code}")
        self.status_code = status_code


def model_chain() -> list[str]:
    """ANALYSIS_OPENAI_MODEL, then ANALYSIS_OPENAI_FALLBACK_MODELS (comma-separated) or the Gemini defaults."""
    primary = (os.environ.get("ANALYSIS_OPENAI_MODEL") or DEFAULT_MODEL).strip()
    configured = [m.strip() for m in (os.environ.get("ANALYSIS_OPENAI_FALLBACK_MODELS") or "").split(",") if m.strip()]
    fallbacks = configured or (DEFAULT_GEMINI_FALLBACKS if primary.startswith("gemini-") else [])
    return list(dict.fromkeys([primary, *fallbacks]))


def with_model_fallback(call: Callable[[str], T], chain: list[str] | None = None) -> T:
    """Run `call(model)` with the first model that can answer.

    A model that fails with 404/429/503 is skipped for the rest of this process.
    Any other error is raised at once.
    """
    chain = chain or model_chain()
    usable = [m for m in chain if m not in _unavailable] or chain
    last_error: Exception | None = None
    for model in usable:
        try:
            return call(model)
        except Exception as exc:  # noqa: BLE001 - re-raised below unless it is a model-availability error
            status = getattr(exc, "status_code", None)
            if status not in MODEL_UNAVAILABLE_STATUS:
                raise
            _unavailable.add(model)
            print(f"[llm] {model} unavailable (HTTP {status}); trying the next model", file=sys.stderr)
            last_error = exc
    assert last_error is not None
    raise last_error


async def with_model_fallback_async(call: Callable[[str], Awaitable[T]], chain: list[str] | None = None) -> T:
    """Async twin of with_model_fallback, for Browser Use."""
    chain = chain or model_chain()
    usable = [m for m in chain if m not in _unavailable] or chain
    last_error: Exception | None = None
    for model in usable:
        try:
            return await call(model)
        except Exception as exc:  # noqa: BLE001 - re-raised below unless it is a model-availability error
            status = getattr(exc, "status_code", None)
            if status not in MODEL_UNAVAILABLE_STATUS:
                raise
            _unavailable.add(model)
            print(f"[llm] {model} unavailable (HTTP {status}); trying the next model", file=sys.stderr)
            last_error = exc
    assert last_error is not None
    raise last_error


def chat_json(messages: list[dict[str, str]], temperature: float = 0) -> str:
    """One JSON-mode chat completion on the first available model; returns the raw JSON text."""
    client = OpenAI(
        api_key=os.environ["OPENAI_API_KEY"],
        base_url=os.environ.get("OPENAI_BASE_URL") or None,
    )

    def call(model: str) -> str:
        resp = client.chat.completions.create(
            model=model,
            temperature=temperature,
            response_format={"type": "json_object"},
            messages=messages,
        )
        return resp.choices[0].message.content or "{}"

    return with_model_fallback(call)
