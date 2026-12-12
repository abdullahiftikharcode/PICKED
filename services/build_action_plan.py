"""Stage 05a: Synthesize prioritized Action[] and unified demo-bundle.json.

Consumes Stage 01-04 outputs strictly from disk and produces:
- stages/05_action-plan-and-dashboard/output/action-plan.json
- stages/05_action-plan-and-dashboard/output/demo-bundle.json
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from openai import OpenAI

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_02_OUT = REPO_ROOT / "stages" / "02_ai-discovery" / "output"
STAGE_03_OUT = REPO_ROOT / "stages" / "03_olostep-investigation" / "output"
STAGE_04_OUT = REPO_ROOT / "stages" / "04_customer-journey" / "output"
STAGE_05_OUT = REPO_ROOT / "stages" / "05_action-plan-and-dashboard" / "output"

BOILERPLATE_DOMAINS = {"mapbox.com", "apps.mapbox.com", "openstreetmap.org"}


def ensure_previous_stages_passed() -> None:
    for label, folder in [
        ("Stage 01", STAGE_01_OUT),
        ("Stage 02", STAGE_02_OUT),
        ("Stage 03", STAGE_03_OUT),
        ("Stage 04", STAGE_04_OUT),
    ]:
        check = folder / "check.md"
        if not check.exists():
            raise RuntimeError(f"{label} missing check.md")
        first = check.read_text(encoding="utf-8").splitlines()[0].strip()
        if first != "pass":
            raise RuntimeError(f"{label} check.md did not pass: {first}")


def normalize_competitor_name(name: str) -> str:
    n = name.strip()
    aliases = {
        "Zoro": "Zoro Burger",
        "Brim": "Brim Burgers",
        "Daily Deli": "Daily Deli Co.",
        "Daily Deli Co": "Daily Deli Co.",
    }
    return aliases.get(n, n)


def build_clean_competitor_summary(
    business_name: str, ai_results: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    total = len(ai_results)
    stats: dict[str, dict[str, Any]] = {}
    for r in ai_results:
        target_pos = r.get("position")
        seen_in_query: set[str] = set()
        for c in r.get("competitorDetails", []):
            cname = normalize_competitor_name(str(c.get("name", "")))
            if not cname or cname.lower() == business_name.lower() or cname in seen_in_query:
                continue
            seen_in_query.add(cname)
            entry = stats.setdefault(
                cname,
                {
                    "name": cname,
                    "domain": c.get("domain"),
                    "appearances": 0,
                    "beatTargetCount": 0,
                    "recommendedCount": 0,
                    "rankSum": 0,
                    "rankCount": 0,
                    "sentimentSum": 0,
                    "visibilitySum": 0,
                },
            )
            entry["appearances"] += 1
            if c.get("isRecommended"):
                entry["recommendedCount"] += 1
            entry["sentimentSum"] += int(c.get("sentiment") or 0)
            entry["visibilitySum"] += int(c.get("visibility") or 0)
            pos = c.get("rankPosition")
            if isinstance(pos, int) and pos > 0:
                entry["rankSum"] += pos
                entry["rankCount"] += 1
            beats = (
                (target_pos is None and (c.get("isRecommended") or pos is not None))
                or (isinstance(pos, int) and isinstance(target_pos, int) and pos < target_pos)
            )
            if beats:
                entry["beatTargetCount"] += 1

    rows = []
    for s in stats.values():
        app = s["appearances"]
        rows.append(
            {
                "name": s["name"],
                "domain": s["domain"],
                "appearances": app,
                "shareRate": round(app / total, 3) if total else 0,
                "sharePct": round((app / total) * 100) if total else 0,
                "beatTargetCount": s["beatTargetCount"],
                "recommendedCount": s["recommendedCount"],
                "avgPosition": round(s["rankSum"] / s["rankCount"], 2) if s["rankCount"] else None,
                "avgSentiment": round(s["sentimentSum"] / app) if app else 0,
                "avgVisibility": round(s["visibilitySum"] / app) if app else 0,
            }
        )
    rows.sort(key=lambda x: (-x["beatTargetCount"], -x["appearances"], x["avgPosition"] or 99))
    return rows


def main() -> None:
    ensure_previous_stages_passed()

    business = json.loads((STAGE_01_OUT / "business.json").read_text(encoding="utf-8"))
    personas = json.loads((STAGE_01_OUT / "personas.json").read_text(encoding="utf-8"))
    queries = json.loads((STAGE_01_OUT / "queries.json").read_text(encoding="utf-8"))
    ai_results = json.loads((STAGE_02_OUT / "ai-results.json").read_text(encoding="utf-8"))
    vis_summary = json.loads((STAGE_02_OUT / "visibility-summary.json").read_text(encoding="utf-8"))
    evidence = json.loads((STAGE_03_OUT / "evidence.json").read_text(encoding="utf-8"))
    gaps = json.loads((STAGE_03_OUT / "gap-explanations.json").read_text(encoding="utf-8"))
    olostep_cache = json.loads((STAGE_03_OUT / "olostep-cache.json").read_text(encoding="utf-8"))
    journeys = json.loads((STAGE_04_OUT / "journey-results.json").read_text(encoding="utf-8"))

    # Filter out boilerplate map attributions from AI citations
    cleaned_results = []
    for r in ai_results:
        cits = [c for c in r.get("citations", []) if c.get("domain") not in BOILERPLATE_DOMAINS]
        r_copy = dict(r)
        r_copy["citations"] = cits
        cleaned_results.append(r_copy)

    clean_competitors = build_clean_competitor_summary(business["name"], cleaned_results)
    top_comp = clean_competitors[0] if clean_competitors else None

    llm = OpenAI(
        api_key=os.environ["OPENAI_API_KEY"],
        base_url=os.environ["OPENAI_BASE_URL"],
    )
    model = os.environ.get("ANALYSIS_OPENAI_MODEL", "gemini-2.5-flash")

    prompt = f"""
You are producing the final prioritized Action Plan and Overview insight for PICKED.
Business: {business['name']} ({business['websiteUrl']}) in {business.get('neighborhood')}, {business['city']}.

AI Visibility Summary:
- Mentioned & recommended in {vis_summary['recommendedCount']} of {vis_summary['totalRuns']} customer searches ({round(vis_summary['recommendationRate']*100)}%).
- Average position when recommended: #{vis_summary['averagePosition']}.
- Top competitors beating {business['name']}: {json.dumps(clean_competitors[:4], indent=2)}

Olostep Investigation Findings (map urlsCount={(olostep_cache.get('map') or {}).get('urlsCount', 0)}):
{json.dumps(gaps, indent=2)}

Evidence URLs available (use ONLY these real URLs):
{json.dumps([{"sourceUrl": e["sourceUrl"], "sourceType": e["sourceType"], "claim": e["claim"], "collectedAt": e["collectedAt"]} for e in evidence], indent=2)}

Customer Journey Simulation ({journeys[0]['personaName']} on {business['websiteUrl']}):
{json.dumps(journeys[0], indent=2)}

Produce ONLY valid JSON with:
1. "whatsHappening": a crisp 2-3 sentence executive summary for the Overview screen explaining what AI assistants currently do, why competitors win, and what the website journey showed.
2. "actions": 4 prioritized fixes (3-5 items, ordered critical -> high -> medium), each grounded strictly in the Olostep evidence URLs above and/or the Browser Use journey friction. Never invent URLs or promise automatic website edits.

Schema:
{{
  "whatsHappening": "...",
  "actions": [
    {{
      "id": "action-01",
      "priority": "critical | high | medium",
      "title": "Short imperative fix title",
      "reason": "Concrete evidence-backed reason referencing Stage 02/03/04 findings",
      "evidence": [
        {{
          "sourceUrl": "https://...",
          "sourceType": "business-site | citation | review | directory | competitor",
          "claim": "...",
          "supports": ["..."],
          "collectedAt": "..."
        }}
      ],
      "expectedImpact": "Specific expected impact on AI discovery or conversion"
    }}
  ]
}}
"""

    resp = llm.chat.completions.create(
        model=model,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": "Return strict valid JSON only."},
            {"role": "user", "content": prompt},
        ],
    )
    parsed = json.loads(resp.choices[0].message.content or "{}")
    actions = parsed.get("actions", [])
    whats_happening = parsed.get("whatsHappening", "")

    valid_urls = {e["sourceUrl"] for e in evidence}
    for act in actions:
        act["evidence"] = [
            ev for ev in act.get("evidence", []) if ev.get("sourceUrl") in valid_urls
        ]

    (STAGE_05_OUT / "action-plan.json").write_text(
        json.dumps(actions, indent=2), encoding="utf-8"
    )

    demo_bundle = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "business": business,
        "personas": personas,
        "queries": queries,
        "overview": {
            "aiVisibilityPct": round(vis_summary["recommendationRate"] * 100),
            "mentionRatePct": round(vis_summary["mentionRate"] * 100),
            "recommendedCount": vis_summary["recommendedCount"],
            "totalQueries": vis_summary["totalRuns"],
            "averagePosition": vis_summary["averagePosition"],
            "topCompetitor": top_comp,
            "whatsHappening": whats_happening,
            "topAction": actions[0] if actions else None,
        },
        "competitors": clean_competitors,
        "aiResults": cleaned_results,
        "visibilitySummary": vis_summary,
        "olostep": {
            "map": olostep_cache.get("map"),
            "searchesCount": len(olostep_cache.get("searches", [])),
            "answersCount": len(olostep_cache.get("answers", [])),
            "scrapesCount": len(olostep_cache.get("scrapes", [])),
            "answers": olostep_cache.get("answers", []),
            "evidence": evidence,
            "gapExplanations": gaps,
        },
        "customerJourneys": journeys,
        "actions": actions,
    }
    (STAGE_05_OUT / "demo-bundle.json").write_text(
        json.dumps(demo_bundle, indent=2), encoding="utf-8"
    )
    print(
        f"Stage 05a complete: {len(actions)} actions, demo-bundle.json written."
    )


if __name__ == "__main__":
    main()
