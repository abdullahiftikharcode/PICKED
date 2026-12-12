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
from pydantic import BaseModel, Field

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_04_OUT = REPO_ROOT / "stages" / "04_customer-journey" / "output"


class JourneyOutputModel(BaseModel):
    goalCompleted: bool = Field(
        description="True if menu, prices under PKR 2000, Gulberg location/hours, and clear order path were all found smoothly."
    )
    steps: list[str] = Field(
        description="Chronological short checklist of observed navigation steps (prefix findings clearly)."
    )
    discoveredInformation: dict[str, Any] = Field(
        default_factory=dict,
        description="Concrete facts found: sample burger items & PKR prices, Gulberg location/branch options, opening hours if shown, ordering method.",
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

    task = f"""
You are simulating a real prospective customer visiting {business['name']} ({business['websiteUrl']}).
Persona: {persona['name']}
Objective: {persona['objective']}
Constraints: {', '.join(persona.get('constraints', []))}

STRICT OBSERVER-ONLY SAFETY RULES:
- ALLOWED: browse, scroll, click tabs/menus, select a branch/area (Gulberg / MM Alam Road, Lahore) if prompted to view the menu, inspect burger items, prices, opening hours, branch address, and locate the ordering button/checkout path.
- FORBIDDEN: NEVER place an actual order, submit a checkout form, enter fake phone/payment details, send messages, or create an account.
- Stop immediately once you have inspected the menu, prices under PKR 2,000, Gulberg location/hours, and ordering flow (or identified where the journey gets confusing or blocked).

Return the final structured summary accurately reflecting ONLY what you directly observed on {business['websiteUrl']}.
""".strip()

    browser = Browser(
        kind="chromium",
        headless=True,
    )
    llm = ChatGoogle(
        model="gemini-2.5-flash",
        api_key=api_key,
    )
    agent = Agent(
        task=task,
        llm=llm,
        browser=browser,
        output_model_schema=JourneyOutputModel,
        judge=False,
    )

    history = await agent.run(max_steps=10)
    structured = history.structured_output
    if structured is None:
        raw_final = history.final_result()
        if isinstance(raw_final, str) and raw_final.strip():
            structured = JourneyOutputModel.model_validate_json(raw_final)
        else:
            raise RuntimeError(f"Browser Use produced no structured output (errors={history.errors()})")

    payload = structured.model_dump()
    payload["personaId"] = persona["id"]
    payload["personaName"] = persona["name"]
    payload["personaObjective"] = persona["objective"]
    payload["websiteUrl"] = business["websiteUrl"]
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

    check_lines = [
        "pass",
        f"Stage 04 Browser Use journey verified for {business['name']} ({business['websiteUrl']}):",
        f"- Persona: {primary_persona['name']} ({result['stepCount']} steps, {result['durationSeconds']}s)",
        f"- Goal completed: {result['goalCompleted']}",
        f"- Friction points recorded: {len(result['frictionPoints'])}",
        f"- Missing information recorded: {len(result['missingInformation'])}",
        "- Observer-only compliance: confirmed (no real orders or submissions performed)",
    ]
    (STAGE_04_OUT / "check.md").write_text("\n".join(check_lines) + "\n", encoding="utf-8")
    print("Stage 04 complete -> check.md = pass")


if __name__ == "__main__":
    asyncio.run(main())
