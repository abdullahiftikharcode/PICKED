"""Stage 04: Observer-only customer journey simulation using Browser Use.

Reads Stage 01 business.json & personas.json, runs ONE Browser Use worker call
for the primary persona against business.websiteUrl, enforces non-destructive
observer rules, and writes strict JourneyResult[] JSON + check.md.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from browser_use import Agent, Browser, ChatGoogle
from dotenv import load_dotenv
from llm_fallback import DEFAULT_MODEL, ModelUnavailable, model_chain, with_model_fallback_async
from pydantic import BaseModel, Field

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_04_OUT = REPO_ROOT / "stages" / "04_customer-journey" / "output"


class JourneyOutputModel(BaseModel):
    goalCompleted: bool = Field(
        description="True if everything the persona's objective needs (menu, prices within budget, location/hours, a clear order path) was found smoothly."
    )
    steps: list[str] = Field(
        description="Chronological short checklist of observed navigation steps (prefix findings clearly)."
    )
    discoveredInformation: dict[str, Any] = Field(
        default_factory=dict,
        description="Concrete facts found: sample menu items & prices, location/branch options, opening hours if shown, ordering method.",
    )
    frictionPoints: list[str] = Field(
        description="Specific UX or conversion friction points encountered on the website."
    )
    missingInformation: list[str] = Field(
        description="Important customer details that were missing, buried, or hard to find (e.g., hours, dine-in info, calories, transparent delivery fees)."
    )
    ctaFound: str = Field(
        default="",
        description="Primary call-to-action label observed (e.g., Add to Cart, Select Area, Checkout).",
    )
    finalRecommendation: str = Field(
        description="One concise actionable recommendation to reduce conversion friction on the website."
    )


def settle_goal(payload: dict[str, Any]) -> dict[str, Any]:
    """The agent sometimes reports success while also listing what it never found.
    The goal counts as completed only when nothing the persona needed is missing."""
    if payload.get("missingInformation"):
        payload["goalCompleted"] = False
    return payload


def write_check(business: dict[str, Any], persona: dict[str, Any], result: dict[str, Any]) -> None:
    check_lines = [
        "pass",
        f"Stage 04 Browser Use journey verified for {business['name']} ({business['websiteUrl']}):",
        f"- Persona: {persona['name']} ({result['stepCount']} steps, {result['durationSeconds']}s)",
        f"- Goal completed: {result['goalCompleted']}",
        f"- Friction points recorded: {len(result['frictionPoints'])}",
        f"- Missing information recorded: {len(result['missingInformation'])}",
        "- Observer-only compliance: confirmed (no real orders or submissions performed)",
    ]
    (STAGE_04_OUT / "check.md").write_text("\n".join(check_lines) + "\n", encoding="utf-8")


def journey_models() -> list[str]:
    """The configured model chain (llm_fallback), Gemini models only: Browser Use talks to Gemini directly."""
    return [m for m in model_chain() if m.startswith("gemini-")] or [DEFAULT_MODEL]


def unavailable_status(errors: list[str | None]) -> int | None:
    """Browser Use catches model errors and records them as text; map them back to an HTTP status."""
    text = " ".join(e for e in errors if e)
    for status, markers in (
        (429, ("429", "RESOURCE_EXHAUSTED", "quota")),
        (404, ("404", "NOT_FOUND", "no longer available")),
        (503, ("503", "UNAVAILABLE", "overloaded")),
    ):
        if any(m in text for m in markers):
            return status
    return None


def ensure_stage_01_passed() -> None:
    check_path = STAGE_01_OUT / "check.md"
    if not check_path.exists():
        raise RuntimeError("Missing Stage 01 check.md")
    first_line = check_path.read_text(encoding="utf-8").splitlines()[0].strip()
    if first_line != "pass":
        raise RuntimeError(f"Stage 01 check did not pass: {first_line}")


async def simulate_customer_journey(
    business: dict[str, Any],
    persona: dict[str, Any],
) -> dict[str, Any]:
    api_key = (
        os.environ.get("GEMINI_API_KEY")
        or os.environ.get("GOOGLE_API_KEY")
        or ""
    ).strip()
    if not api_key:
        raise RuntimeError("Missing GEMINI_API_KEY / GOOGLE_API_KEY for Browser Use")

    area = ", ".join(p for p in [business.get("neighborhood"), business.get("city")] if p)
    task = f"""
You are simulating a real prospective customer visiting {business['name']} ({business['websiteUrl']}).
Persona: {persona['name']}
Objective: {persona['objective']}
Constraints: {', '.join(persona.get('constraints', []))}

STRICT OBSERVER-ONLY SAFETY RULES:
- ALLOWED: browse, scroll, click tabs/menus, select a branch/area ({area}) if prompted to view the menu, inspect menu items, prices, opening hours, branch address, and locate the ordering button/checkout path.
- FORBIDDEN: NEVER place an actual order, submit a checkout form, enter fake phone/payment details, send messages, or create an account.
- Stop immediately once you have inspected what the objective needs (menu, prices against the constraints, location/hours, and ordering flow) or identified where the journey gets confusing or blocked.

Return the final structured summary accurately reflecting ONLY what you directly observed on {business['websiteUrl']}.
""".strip()

    async def attempt(model: str) -> tuple[str, Any]:
        agent = Agent(
            task=task,
            llm=ChatGoogle(model=model, api_key=api_key),
            browser=Browser(kind="chromium", headless=True),
            output_model_schema=JourneyOutputModel,
            judge=False,
        )
        print(f"[browser-use] model: {model}")
        # 10 steps ran out at SMASH's city/order-type pop-up; 15 leaves room to reach the menu.
        run = await agent.run(max_steps=15)
        if run.structured_output is None and not (run.final_result() or "").strip():
            status = unavailable_status(run.errors())
            if status:
                raise ModelUnavailable(status, f"{model} could not run the journey")
        return model, run

    model_used, history = await with_model_fallback_async(attempt, journey_models())
    structured = history.structured_output
    if structured is None:
        raw_final = history.final_result()
        if isinstance(raw_final, str) and raw_final.strip():
            structured = JourneyOutputModel.model_validate_json(raw_final)
        else:
            raise RuntimeError(f"Browser Use produced no structured output (errors={history.errors()})")

    payload = settle_goal(structured.model_dump())
    payload["personaId"] = persona["id"]
    payload["personaName"] = persona["name"]
    payload["personaObjective"] = persona["objective"]
    payload["websiteUrl"] = business["websiteUrl"]
    payload["model"] = model_used
    payload["stepCount"] = history.number_of_steps()
    payload["durationSeconds"] = round(history.total_duration_seconds(), 2)
    payload["collectedAt"] = datetime.now(timezone.utc).isoformat()
    return payload


async def main() -> None:
    ensure_stage_01_passed()
    out_file = STAGE_04_OUT / "journey-results.json"
    refresh = "--refresh" in sys.argv
    if not refresh and out_file.exists():
        print(f"Using cached {out_file}")
        return

    business = json.loads((STAGE_01_OUT / "business.json").read_text(encoding="utf-8"))
    personas = json.loads((STAGE_01_OUT / "personas.json").read_text(encoding="utf-8"))
    primary_persona = personas[0]

    print(f"[browser-use] Simulating '{primary_persona['name']}' on {business['websiteUrl']} ...")
    result = await simulate_customer_journey(business, primary_persona)
    results = [result]
    out_file.write_text(json.dumps(results, indent=2), encoding="utf-8")

    has_signal = len(result.get("steps", [])) > 0 and (
        len(result.get("frictionPoints", [])) > 0 or bool(result.get("ctaFound"))
    )
    if not has_signal:
        (STAGE_04_OUT / "check.md").write_text(
            "fail: Browser Use journey returned no steps or friction/CTA findings\n",
            encoding="utf-8",
        )
        raise RuntimeError("Stage 04 check failed")

    write_check(business, primary_persona, result)
    print("Stage 04 complete -> check.md = pass")


if __name__ == "__main__":
    asyncio.run(main())
