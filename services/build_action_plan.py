"""Stage 05a: Synthesize prioritized Action[] and unified demo-bundle.json.

Consumes Stage 01-04 outputs strictly from disk and produces:
- stages/05_action-plan-and-dashboard/output/action-plan.json
- stages/05_action-plan-and-dashboard/output/demo-bundle.json
"""

from __future__ import annotations

import json
import os
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from llm_fallback import chat_json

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


GENERIC_NAME_WORDS = {"the", "co", "company", "restaurant", "restaurants", "cafe", "café", "kitchen", "pk"}


def _singular(word: str) -> str:
    return word[:-1] if len(word) > 3 and word.endswith("s") else word


def competitor_aliases(business: dict[str, Any], ai_results: list[dict[str, Any]]) -> dict[str, str]:
    """Map every competitor spelling to one display name.

    AI answers name the same place several ways ("Zoro", "Zoro Burger"). Names match when they
    are equal after dropping punctuation, generic words, and the business's own category words.
    The most common spelling wins; ties go to the longest.
    """
    category_words = {_singular(w) for w in re.findall(r"[a-z]+", str(business.get("category", "")).lower())}
    drop = GENERIC_NAME_WORDS | category_words

    def key(name: str) -> str:
        words = [_singular(w) for w in re.findall(r"[a-z0-9]+", name.lower().replace("'", ""))]
        kept = [w for w in words if w not in drop]
        return " ".join(kept or words)

    counts: Counter[str] = Counter()
    for r in ai_results:
        names = [c.get("name", "") for c in r.get("competitorDetails", [])] + list(r.get("competitors", []))
        for raw in names:
            n = str(raw).strip()
            if n:
                counts[n] += 1
    groups: dict[str, list[str]] = {}
    for n in counts:
        groups.setdefault(key(n), []).append(n)
    aliases: dict[str, str] = {}
    for names in groups.values():
        best = max(names, key=lambda n: (counts[n], len(n)))
        for n in names:
            aliases[n] = best
    return aliases


def build_clean_competitor_summary(
    business: dict[str, Any], ai_results: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    business_name = business["name"]
    aliases = competitor_aliases(business, ai_results)
    total = len(ai_results)
    stats: dict[str, dict[str, Any]] = {}
    for r in ai_results:
        target_pos = r.get("position")
        seen_in_query: set[str] = set()
        for c in r.get("competitorDetails", []):
            raw_name = str(c.get("name", "")).strip()
            cname = aliases.get(raw_name, raw_name)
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


KNOWN_BRANDS = {"Google", "Foodpanda", "ChatGPT", "Gemini", "Perplexity", "WhatsApp", "Instagram", "Facebook", "TikTok"}


def sentence_case(title: str, proper: set[str]) -> str:
    """'Close the Review Gap on Mulk.pk' -> 'Close the review gap on mulk.pk', keeping names as written."""
    small = {"the", "a", "an", "and", "of", "on", "in", "at", "for", "with", "to", "by", "&"}
    lookup = {w.lower(): w for w in proper | KNOWN_BRANDS if w.lower() not in small}
    out = []
    for i, word in enumerate(title.split()):
        core = word.strip(".,:;!?()'\"")
        if i == 0:
            out.append(word[:1].upper() + word[1:])
        elif "." in core.strip(".") :  # a domain such as Mulk.pk
            out.append(word.lower())
        elif core.lower() in lookup:
            out.append(word.replace(core, lookup[core.lower()]))
        elif any(c.isupper() for part in core.split("-") for c in part[1:]):  # SMASH, PKR, SEO, ChatGPT
            out.append(word)
        else:
            out.append(word.lower())
    return " ".join(out)


def website_facts(business: dict[str, Any], fix_kit: dict[str, Any] | None) -> str:
    """What Olostep found on the business's own website and menu, as plain facts for the plan prompt."""
    if not fix_kit:
        return ""
    site = fix_kit.get("ownSite") or {}
    crawl = site.get("crawl") or {}
    prices = [i["price"] for s in fix_kit.get("menu", []) for i in s.get("items", []) if i.get("price")]
    under = sum(1 for p in prices if p < 2000)
    lines = [f"What Olostep found on {business['name']}'s own website and menu:"]
    if crawl:
        lines.append(
            f"- Olostep's crawler read {crawl.get('pagesRead', 0)} page(s) of {business['websiteUrl']} "
            f"({crawl.get('medianChars', 0)} characters) and found {crawl.get('pagesWithPrices', 0)} page(s) with a price."
        )
    lines.append(
        f"- {site.get('productPagesWithPrices', 0)} of {site.get('productPagesChecked', 0)} product pages Olostep opened show a price."
    )
    if prices:
        lines.append(
            f"- The {fix_kit['source']['domain']} menu has {len(prices)} priced items from Rs {min(prices):,} to Rs {max(prices):,}; "
            f"{under} of them cost under Rs 2,000."
        )
    if not site.get("productPagesWithPrices") and not crawl.get("pagesWithPrices"):
        lines.append(
            "- Because AI cannot see any price on the website, the critical action must be putting menu prices on the website."
        )
    return "\n".join(lines)


def journey_plain(business: dict[str, Any], journey: dict[str, Any]) -> dict[str, Any]:
    """The robot shopper's notes in words an owner uses: a headline plus each note rewritten, index for index."""
    notes = {
        "friction": journey.get("frictionPoints") or [],
        "missing": journey.get("missingInformation") or [],
        "steps": [str(s) for s in journey.get("steps") or []],
        "advice": journey.get("finalRecommendation") or "",
    }
    if not (notes["friction"] or notes["missing"]):
        return {}
    prompt = (
        f"A test shopper visited {business['websiteUrl']} for {business['name']} and wrote these notes (JSON):\n"
        f"{json.dumps(notes, ensure_ascii=False)}\n"
        "Rewrite them for a restaurant owner who is not technical. Plain words only: say \"pop-up\", never \"modal\"; "
        "no URLs, no jargon, no invented facts. Keep every list the same length and order.\n"
        'Return JSON {"headline": "ONE neutral, factual sentence, at most 20 words, starting with \\"Customers\\", saying what gets in their way", '
        '"friction": [...], "missing": [...], "steps": ["short past-tense step, at most 10 words", ...], '
        '"advice": "what a customer must do to see a price, one sentence"}.'
    )
    try:
        out = json.loads(chat_json([{"role": "user", "content": prompt}]))
    except Exception:  # the dashboard falls back to the robot's own notes
        return {}
    plain: dict[str, Any] = {"headline": str(out.get("headline", "")).strip()}
    for key in ("friction", "missing", "steps"):
        items = out.get(key) or []
        if isinstance(items, list) and len(items) == len(notes[key]):
            plain[key] = [str(x).strip() for x in items]
    if out.get("advice"):
        plain["advice"] = str(out["advice"]).strip()
    return plain


QUICK_WIN_GENERIC = {"your", "listing", "page", "with", "from", "more", "add", "ask", "for", "the"}


def _win_words(text: str, domains: set[str]) -> set[str]:
    words = {w.rstrip("s") for w in re.findall(r"[a-z.]+", text.lower()) if len(w) > 3}
    return words - domains - {d.split(".")[0] for d in domains} - QUICK_WIN_GENERIC


def dedupe_quick_wins(fix_kit: dict[str, Any] | None, actions: list[dict[str, Any]]) -> dict[str, Any] | None:
    """A do-it-yourself win the plan already lists is shown once: on the plan item, marked "no developer needed".

    Matching is by title words; an action about the same site needs one shared word, any other action two.
    """
    if not fix_kit or not fix_kit.get("quickWins"):
        return fix_kit
    domains = {w.get("domain", "") for w in fix_kit["quickWins"] if w.get("domain")}
    kept = []
    for win in fix_kit["quickWins"]:
        words = _win_words(win["title"], domains)
        match = None
        for act in actions:
            about_site = win.get("domain", "") in (
                str(act.get("title", "")).lower() + " " + " ".join(str(e.get("sourceUrl", "")) for e in act.get("evidence", []))
            )
            shared = words & _win_words(str(act.get("title", "")), domains)
            if len(shared) >= (1 if about_site else 2):
                match = act
                break
        if match is None:
            kept.append(win)
            continue
        match["noDeveloper"] = True
        if win.get("url") and not match.get("selfServeUrl"):
            match["selfServeUrl"] = win["url"]
    return {**fix_kit, "quickWins": kept}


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
    # Side-by-side listings (Stage 03) without the raw page text, and the AI fix kit if it was built.
    comparisons = [
        {**pair, **{side: {k: v for k, v in pair[side].items() if k != "markdown"} for side in ("business", "competitor")}}
        for pair in olostep_cache.get("platformComparisons", [])
    ]
    fix_kit_path = STAGE_05_OUT / "fix-kit.json"
    fix_kit = json.loads(fix_kit_path.read_text(encoding="utf-8")) if fix_kit_path.exists() else None

    # Filter out boilerplate map attributions from AI citations
    cleaned_results = []
    for r in ai_results:
        cits = [c for c in r.get("citations", []) if c.get("domain") not in BOILERPLATE_DOMAINS]
        r_copy = dict(r)
        r_copy["citations"] = cits
        cleaned_results.append(r_copy)

    # One spelling per competitor everywhere the dashboard shows names.
    aliases = competitor_aliases(business, cleaned_results)
    for r in cleaned_results:
        names: list[str] = []
        for n in r.get("competitors", []):
            name = aliases.get(str(n).strip(), str(n).strip())
            if name and name not in names:
                names.append(name)
        r["competitors"] = names
        r["competitorDetails"] = [
            {**c, "name": aliases.get(str(c.get("name", "")).strip(), str(c.get("name", "")).strip())}
            for c in r.get("competitorDetails", [])
        ]

    for g in gaps:
        raw = g.get("lostTo") or []
        names = raw if isinstance(raw, list) else str(raw).split(",")  # the model returns either form
        lost = [aliases.get(str(n).strip(), str(n).strip()) for n in names if str(n).strip()]
        g["lostTo"] = ", ".join(dict.fromkeys(lost))

    clean_competitors = build_clean_competitor_summary(business, cleaned_results)
    top_comp = clean_competitors[0] if clean_competitors else None


    prompt = f"""
You are producing the final prioritized Action Plan and Overview insight for PICKED.
Business: {business['name']} ({business['websiteUrl']}) in {business.get('neighborhood')}, {business['city']}.

AI Visibility Summary:
- Mentioned & recommended in {vis_summary['recommendedCount']} of {vis_summary['totalRuns']} customer searches ({round(vis_summary['recommendationRate']*100)}%).
- Average position when recommended: #{vis_summary['averagePosition']}.
- Top competitors beating {business['name']}: {json.dumps(clean_competitors[:4], indent=2)}

Olostep Investigation Findings (map urlsCount={(olostep_cache.get('map') or {}).get('urlsCount', 0)}):
{json.dumps(gaps, indent=2)}

Pages AI assistants cite most, read by Olostep (aiAnswers = how many of the {vis_summary['totalRuns']} AI answers used that site as a source; mentionsBusiness = {business['name']} appears in the page text):
{json.dumps([{k: sc.get(k) for k in ("domain", "aiAnswers", "mentionsBusiness", "competitorsMentioned", "markdownLength")} for sc in olostep_cache.get("scrapes", [])], indent=2)}
Do not tell the business to "get listed" on a page where mentionsBusiness is true; focus on how it is described or ranked there instead.

Side by side on the platforms AI cites most (Olostep read {business['name']}'s page and the top rival's page on the same site):
{json.dumps([{"domain": c["domain"], "aiAnswers": c.get("aiAnswers"), "business": {k: c["business"].get(k) for k in ("name", "url", "rating", "reviews", "reviewsSource", "pricesVisible", "priceRange")}, "competitor": {k: c["competitor"].get(k) for k in ("name", "url", "rating", "reviews", "reviewsSource", "pricesVisible", "priceRange")}} for c in comparisons], indent=2)}
Use ONLY these numbers when comparing ratings, review counts or prices. If {business['name']} already leads on a platform, say so and do not tell it to catch up there.
Where a rival leads on review count on one of these platforms, include one action about closing that gap that quotes both numbers and names the platform.
You only know competitors' listings above and the cited pages: never claim what a competitor's own website contains.
{website_facts(business, fix_kit)}
{"Ready-made files are waiting on the dashboard's What to fix page: a menu file for Google and AI, an AI summary file and a simple menu page, all built from " + fix_kit["source"]["domain"] + ". The dashboard links these files next to the prices action, so do not mention them in any text." if fix_kit else ""}

Evidence URLs available (use ONLY these real URLs; the side-by-side listing URLs above are also allowed):
{json.dumps([{"sourceUrl": e["sourceUrl"], "sourceType": e["sourceType"], "claim": e["claim"], "collectedAt": e["collectedAt"]} for e in evidence], indent=2)}

Customer Journey Simulation ({journeys[0]['personaName']} on {business['websiteUrl']}):
{json.dumps(journeys[0], indent=2)}

Write for a restaurant owner in Lahore reading on a phone, not for a marketer:
- Plain words only. Never use: SEO, meta, schema, structured data, JSON-LD, llms.txt, crawl, crawler, parse, intent, organic, GEO, LLM, aggregator, authority, optimize, leverage, bounce rate, landing view, high-intent.
- Every claim must come from a number or quote above. Do not mention opening hours, late night, delivery times, halal, parking or any feature unless the data above states it.
- Say "AI" for the assistants and "AI answers" for the answers PICKED collected.
- Every action is a concrete step on a named website or with customers. Never suggest "highlighting", "leveraging" or "reinforcing" something the business already does well, and never an action that only checks, verifies, reviews or monitors something: each action must change something customers or AI will see.
{"- Fixes PICKED found on the listings that the owner can do from a phone (prefer these over vague advice): " + json.dumps([{k: w.get(k) for k in ("title", "why", "url")} for w in fix_kit.get("quickWins") or []]) if fix_kit and fix_kit.get("quickWins") else ""}

Produce ONLY valid JSON with:
1. "whatsHappening": 2 short sentences (under 40 words in total): how often AI picks {business['name']} (use {vis_summary['recommendedCount']} of {vis_summary['totalRuns']}) and the main reason a rival wins instead, naming one site and one number from the data above (for example a review count). No abstract words such as aggregate, placement, prominence or visibility.
2. "actions": 4 prioritized fixes (3-5 items, ordered critical -> high -> medium), each grounded strictly in the Olostep evidence URLs above and/or the Browser Use journey friction. Never invent URLs or promise automatic website edits.
   - "title": an instruction the owner or their staff can act on this week, at most 8 words, sentence case.
   - "reason": one sentence, at most 25 words, quoting one number from the data above.
   - "expectedImpact": one sentence, at most 20 words, about customers or AI answers. No invented percentages, and never promise to close or eliminate a gap: say what it narrows or improves.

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

    parsed = json.loads(
        chat_json(
            [
                {"role": "system", "content": "Return strict valid JSON only."},
                {"role": "user", "content": prompt},
            ]
        )
    )
    actions = parsed.get("actions", [])
    whats_happening = parsed.get("whatsHappening", "")

    # Titles in sentence case like the rest of the dashboard; names stay as written.
    proper_words = {
        w.strip(".,'")
        for name in [business["name"], business.get("city", ""), business.get("neighborhood", "")]
        + list(business.get("competitors", []))
        + [c.get("name", "") for c in clean_competitors]
        # Platform names the model writes without the domain ("Foodpanda", "Mulk").
        + [c["domain"].split(".")[0].capitalize() for c in comparisons]
        for w in str(name).split()
        if w.strip(".,'")
    }
    for act in actions:
        act["title"] = sentence_case(str(act.get("title", "")), proper_words)

    valid_urls = {e["sourceUrl"] for e in evidence}
    valid_urls |= {c[side]["url"] for c in comparisons for side in ("business", "competitor") if c[side].get("url")}
    for act in actions:
        act["evidence"] = [
            ev for ev in act.get("evidence", []) if ev.get("sourceUrl") in valid_urls
        ]

    fix_kit_view = dedupe_quick_wins(fix_kit, actions)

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
            "questionsCount": len(queries),
            "enginesTested": vis_summary.get("enginesTested", []),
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
            "scrapes": [
                {k: s.get(k) for k in (
                    "id", "url", "domain", "title", "origin", "aiCitations", "aiAnswers", "mentionsBusiness",
                    "competitorsMentioned", "markdownLength", "error", "collectedAt",
                )}
                for s in olostep_cache.get("scrapes", [])
            ],
            "requests": olostep_cache.get("requests", []),
            "aiCitedDomains": olostep_cache.get("aiCitedDomains", []),
            "platformComparisons": comparisons,
            "evidence": evidence,
            "gapExplanations": gaps,
        },
        "customerJourneys": [
            {**j, **({"plain": jp, "headline": jp.get("headline", "")} if (jp := journey_plain(business, j)) else {})}
            if i == 0
            else j
            for i, j in enumerate(journeys)
        ],
        "actions": actions,
        "fixKit": fix_kit_view,
    }
    (STAGE_05_OUT / "demo-bundle.json").write_text(
        json.dumps(demo_bundle, indent=2), encoding="utf-8"
    )
    print(
        f"Stage 05a complete: {len(actions)} actions, demo-bundle.json written."
    )


if __name__ == "__main__":
    main()
