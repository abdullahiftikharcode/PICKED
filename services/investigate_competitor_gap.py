"""Stage 03: Olostep competitor & citation gap investigator.

Reads Stage 01 & Stage 02 outputs, queries Olostep (Map, Search, Scrape, Answer),
caches raw timestamped responses, and synthesizes Evidence[] and GapExplanation[]
with strict source URL traceability.
"""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from dotenv import load_dotenv
from olostep import Olostep
from openai import OpenAI

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_02_OUT = REPO_ROOT / "stages" / "02_ai-discovery" / "output"
STAGE_03_OUT = REPO_ROOT / "stages" / "03_olostep-investigation" / "output"

IGNORED_MAP_DOMAINS = {"mapbox.com", "apps.mapbox.com", "openstreetmap.org"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def ensure_previous_stages_passed() -> None:
    for name, folder in [("Stage 01", STAGE_01_OUT), ("Stage 02", STAGE_02_OUT)]:
        check_path = folder / "check.md"
        if not check_path.exists():
            raise RuntimeError(f"{name} missing check.md")
        first_line = check_path.read_text(encoding="utf-8").splitlines()[0].strip()
        if first_line != "pass":
            raise RuntimeError(f"{name} check.md did not pass: {first_line}")


def normalize_domain(url: str) -> str:
    try:
        return urlparse(url).hostname.replace("www.", "") if urlparse(url).hostname else ""
    except Exception:
        return ""


def investigate_competitor_gap(
    business: dict[str, Any],
    ai_results: list[dict[str, Any]],
    visibility_summary: dict[str, Any],
    *,
    refresh: bool = False,
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    cache_path = STAGE_03_OUT / "olostep-cache.json"
    if not refresh and cache_path.exists():
        cache = json.loads(cache_path.read_text(encoding="utf-8"))
    else:
        olostep_key = os.environ.get("OLOSTEP_API_KEY", "").strip()
        if not olostep_key:
            raise RuntimeError("Missing OLOSTEP_API_KEY in environment")

        client = Olostep(api_key=olostep_key)
        cache = {
            "businessId": business["id"],
            "collectedAt": now_iso(),
            "map": None,
            "searches": [],
            "scrapes": [],
            "answers": [],
        }

        # 1. Olostep Map on target business website
        print(f"[olostep] Mapping {business['websiteUrl']} ...")
        try:
            sitemap = client.maps.create(url=business["websiteUrl"], top_n=25)
            urls = list(getattr(sitemap, "urls", []) or [])
            cache["map"] = {
                "url": business["websiteUrl"],
                "urlsCount": len(urls),
                "urls": urls[:25],
                "collectedAt": now_iso(),
            }
        except Exception as exc:
            cache["map"] = {
                "url": business["websiteUrl"],
                "urlsCount": 0,
                "urls": [],
                "error": str(exc),
                "collectedAt": now_iso(),
            }

        # Pick top winning competitors (deduped against target)
        top_comps: list[str] = []
        for c in visibility_summary.get("competitorPressure", []):
            cname = str(c.get("name", "")).strip()
            if cname and cname.lower() != business["name"].lower() and cname not in top_comps:
                top_comps.append(cname)
            if len(top_comps) >= 4:
                break
        if not top_comps:
            top_comps = list(business.get("competitors", []))[:4]

        # 2. Olostep Searches for local rankings, directories, and top competitors
        search_queries = [
            f"best burgers {business.get('neighborhood', 'Gulberg')} {business['city']} {' '.join(top_comps[:2])}",
            f"{top_comps[0]} {business.get('neighborhood', 'Gulberg')} {business['city']} burger reviews menu",
            f"{business['name']} {business.get('neighborhood', 'Gulberg')} {business['city']} burger",
        ]
        if len(top_comps) > 1:
            search_queries.append(
                f"{top_comps[1]} {business.get('neighborhood', 'Gulberg')} {business['city']} burger"
            )

        candidate_urls: list[dict[str, str]] = []
        seen_urls: set[str] = set()

        # Include any non-boilerplate citations captured by Stage 02
        for r in ai_results:
            for cit in r.get("citations", []):
                u = cit.get("url", "").strip()
                dom = normalize_domain(u)
                if u and dom not in IGNORED_MAP_DOMAINS and u not in seen_urls:
                    seen_urls.add(u)
                    candidate_urls.append(
                        {"url": u, "title": cit.get("title") or dom, "origin": "ai-citation"}
                    )

        for q in search_queries:
            print(f"[olostep] Searching: {q}")
            try:
                sr = client.searches.create(query=q, limit=6)
                links_obj = getattr(sr, "links", None)
                if links_obj is None and hasattr(sr, "result"):
                    links_obj = getattr(sr.result, "links", [])
                parsed_links: list[dict[str, Any]] = []
                for link in links_obj or []:
                    u = getattr(link, "url", None) or (link.get("url") if isinstance(link, dict) else None)
                    title = getattr(link, "title", None) or (link.get("title") if isinstance(link, dict) else None)
                    snippet = getattr(link, "snippet", None) or (link.get("snippet") if isinstance(link, dict) else None)
                    if u:
                        parsed_links.append({"url": str(u), "title": str(title or ""), "snippet": str(snippet or "")})
                        if str(u) not in seen_urls and normalize_domain(str(u)) not in IGNORED_MAP_DOMAINS:
                            seen_urls.add(str(u))
                            candidate_urls.append(
                                {"url": str(u), "title": str(title or normalize_domain(str(u))), "origin": f"search:{q}"}
                            )
                cache["searches"].append(
                    {"query": q, "links": parsed_links, "collectedAt": now_iso()}
                )
            except Exception as exc:
                cache["searches"].append(
                    {"query": q, "links": [], "error": str(exc), "collectedAt": now_iso()}
                )

        # 3. Olostep Answers for sourced synthesis of competitor wins vs SMASH
        answer_tasks = [
            (
                f"Why are {', '.join(top_comps[:3])} frequently recommended for burgers in "
                f"{business.get('neighborhood', 'Gulberg')}, {business['city']}, and what web directories, "
                f"review platforms, or local guides cite them compared to {business['name']} ({business['websiteUrl']})?"
            ),
            (
                f"Compare the online presence, menu transparency, pricing visibility, and review footprint of "
                f"{business['name']} ({business['websiteUrl']}) vs {top_comps[0]} and {top_comps[1] if len(top_comps) > 1 else 'Daily Deli Co.'} "
                f"in {business['city']}."
            ),
        ]
        for task in answer_tasks:
            print(f"[olostep] Answer: {task[:80]}...")
            try:
                ans = client.answers.create(task=task)
                res_obj = getattr(ans, "result", None) or ans
                sources = list(getattr(res_obj, "sources", None) or getattr(ans, "sources", None) or [])
                json_content = getattr(res_obj, "json_content", None) or getattr(ans, "json_content", None)
                cache["answers"].append(
                    {
                        "task": task,
                        "jsonContent": json_content,
                        "sources": sources,
                        "collectedAt": now_iso(),
                    }
                )
                for src_url in sources:
                    if src_url and src_url not in seen_urls and normalize_domain(src_url) not in IGNORED_MAP_DOMAINS:
                        seen_urls.add(src_url)
                        candidate_urls.append(
                            {"url": src_url, "title": normalize_domain(src_url), "origin": "olostep-answer"}
                        )
            except Exception as exc:
                cache["answers"].append(
                    {"task": task, "error": str(exc), "sources": [], "collectedAt": now_iso()}
                )

        # 4. Olostep Scrapes on business site + top candidate third-party / competitor pages
        scrape_targets = [{"url": business["websiteUrl"], "title": f"{business['name']} Official Website", "origin": "business-site"}]
        # Prioritize non-social / diverse high-signal domains (TripAdvisor, Reddit, Foodpanda, Tossdown, blogs, competitor sites)
        for item in candidate_urls:
            u = item["url"]
            if u.rstrip("/") == business["websiteUrl"].rstrip("/"):
                continue
            dom = normalize_domain(u)
            if not dom:
                continue
            scrape_targets.append(item)
            if len(scrape_targets) >= 8:
                break

        for target in scrape_targets:
            u = target["url"]
            print(f"[olostep] Scraping: {u}")
            try:
                sc = client.scrapes.create(
                    url_to_scrape=u,
                    formats=["markdown"],
                    wait_before_scraping=2500,
                )
                md = getattr(sc, "markdown_content", None) or ""
                if not md and hasattr(sc, "result"):
                    md = getattr(sc.result, "markdown_content", None) or ""
                cache["scrapes"].append(
                    {
                        "url": u,
                        "domain": normalize_domain(u),
                        "title": target.get("title", ""),
                        "origin": target.get("origin", ""),
                        "markdownLength": len(md),
                        "markdownSnippet": md[:3000],
                        "collectedAt": now_iso(),
                    }
                )
            except Exception as exc:
                cache["scrapes"].append(
                    {
                        "url": u,
                        "domain": normalize_domain(u),
                        "title": target.get("title", ""),
                        "origin": target.get("origin", ""),
                        "markdownLength": 0,
                        "markdownSnippet": "",
                        "error": str(exc),
                        "collectedAt": now_iso(),
                    }
                )

        cache_path.write_text(json.dumps(cache, indent=2), encoding="utf-8")
        print(f"[olostep] Cached raw evidence -> {cache_path}")

    # 5. Synthesize strict Evidence[] and GapExplanation[] from Olostep cache via LLM
    llm = OpenAI(
        api_key=os.environ["OPENAI_API_KEY"],
        base_url=os.environ["OPENAI_BASE_URL"],
    )
    model = os.environ.get("ANALYSIS_OPENAI_MODEL", "gemini-2.5-flash")

    losing_queries = [
        {
            "queryId": r["queryId"],
            "queryText": r["queryText"],
            "position": r.get("position"),
            "recommended": r.get("recommended"),
            "competitors": r.get("competitors", []),
        }
        for r in ai_results
        if not r.get("recommended") or (r.get("position") is not None and r.get("position") > 1)
    ]

    compact_scrapes = [
        {
            "url": s["url"],
            "domain": s["domain"],
            "title": s.get("title", ""),
            "origin": s.get("origin", ""),
            "markdownLength": s.get("markdownLength", 0),
            "snippet": s.get("markdownSnippet", "")[:1400],
            "collectedAt": s["collectedAt"],
        }
        for s in cache.get("scrapes", [])
    ]

    synthesis_prompt = f"""
You are a precision web-evidence analyst for PICKED.
Target business: {business['name']} ({business['websiteUrl']}) in {business.get('neighborhood', '')}, {business['city']}.

Stage 02 AI Discovery Summary:
{json.dumps(visibility_summary.get('humanSummary', []), indent=2)}

Queries where {business['name']} lost or ranked behind competitors:
{json.dumps(losing_queries, indent=2)}

Olostep Map of {business['websiteUrl']}:
{json.dumps(cache.get('map'), indent=2)}

Olostep Search Links:
{json.dumps(cache.get('searches'), indent=2)[:4000]}

Olostep Answers Synthesis:
{json.dumps(cache.get('answers'), indent=2)[:3500]}

Olostep Scraped Pages:
{json.dumps(compact_scrapes, indent=2)}

RULES:
1. EVERY evidence item and every gap explanation MUST cite ONLY real URLs present in the Olostep Map, Search Links, Answers sources, or Scraped Pages above. NEVER invent a URL.
2. NEVER overclaim definitive causality from suggestive sources; use "likely reason" in `interpretation` when explaining why competitors rank higher.
3. Produce 6-10 `evidence` items covering the business site (`smashlahore.pk`), winning competitors (especially MEG, Zoro Burger, Brim Burgers, Daily Deli Co.), and third-party directories/guides/discussions.
4. Produce 3-5 `gapExplanations` tying specific losing queries and winning competitors to the Olostep evidence.
5. Return ONLY valid JSON with keys `evidence` and `gapExplanations`:

{{
  "evidence": [
    {{
      "sourceUrl": "https://...",
      "title": "...",
      "sourceType": "directory | review | competitor | business-site | citation | other",
      "claim": "Specific factual observation from the Olostep data",
      "supports": ["competitor or gap tag"],
      "relation": "competitor-strength | business-gap | third-party-roundup",
      "collectedAt": "ISO timestamp from the Olostep record"
    }}
  ],
  "gapExplanations": [
    {{
      "id": "gap-01",
      "lostTo": "MEG / Zoro Burger",
      "queryId": "q-01",
      "queryText": "What are the best burger places in Gulberg Lahore? ...",
      "problem": "...",
      "evidence": [
        {{
          "url": "https://...",
          "title": "...",
          "claim": "...",
          "collectedAt": "..."
        }}
      ],
      "interpretation": "Likely reason: ...",
      "recommended_action": "..."
    }}
  ]
}}
"""

    resp = llm.chat.completions.create(
        model=model,
        temperature=0,
        response_format={"type": "json_object"},
        messages=[
            {
                "role": "system",
                "content": "Return strict valid JSON only. Cite only URLs present in the Olostep evidence provided.",
            },
            {"role": "user", "content": synthesis_prompt},
        ],
    )
    raw = resp.choices[0].message.content or "{}"
    parsed = json.loads(raw)

    evidence = parsed.get("evidence", [])
    gaps = parsed.get("gapExplanations", [])

    # Validate URL grounding against all URLs observed in Olostep cache
    valid_urls = {business["websiteUrl"].rstrip("/")}
    for s in cache.get("scrapes", []):
        if s.get("url"):
            valid_urls.add(s["url"].rstrip("/"))
    for sr in cache.get("searches", []):
        for lnk in sr.get("links", []):
            if lnk.get("url"):
                valid_urls.add(lnk["url"].rstrip("/"))
    for ans in cache.get("answers", []):
        for src in ans.get("sources", []):
            if src:
                valid_urls.add(src.rstrip("/"))
    for u in (cache.get("map") or {}).get("urls", []):
        valid_urls.add(u.rstrip("/"))

    def is_grounded(url: str) -> bool:
        clean = url.rstrip("/")
        return clean in valid_urls or any(clean.startswith(v) or v.startswith(clean) for v in valid_urls if len(v) > 12)

    evidence = [e for e in evidence if is_grounded(str(e.get("sourceUrl", "")))]
    for g in gaps:
        g["evidence"] = [ev for ev in g.get("evidence", []) if is_grounded(str(ev.get("url", "")))]

    (STAGE_03_OUT / "evidence.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
    (STAGE_03_OUT / "gap-explanations.json").write_text(json.dumps(gaps, indent=2), encoding="utf-8")

    return cache, evidence, gaps


def main() -> None:
    ensure_previous_stages_passed()
    refresh = "--refresh" in sys.argv
    business = json.loads((STAGE_01_OUT / "business.json").read_text(encoding="utf-8"))
    ai_results = json.loads((STAGE_02_OUT / "ai-results.json").read_text(encoding="utf-8"))
    summary = json.loads((STAGE_02_OUT / "visibility-summary.json").read_text(encoding="utf-8"))

    cache, evidence, gaps = investigate_competitor_gap(
        business, ai_results, summary, refresh=refresh
    )

    if len(evidence) == 0 or len(gaps) == 0 or any(len(g.get("evidence", [])) == 0 for g in gaps):
        (STAGE_03_OUT / "check.md").write_text(
            "fail: missing Olostep evidence or ungrounded gap explanations\n", encoding="utf-8"
        )
        raise RuntimeError("Stage 03 check failed")

    check_lines = [
        "pass",
        f"Stage 03 Olostep investigation verified for {business['name']}:",
        f"- Map URLs found on {business['websiteUrl']}: {(cache.get('map') or {}).get('urlsCount', 0)}",
        f"- Olostep searches run: {len(cache.get('searches', []))}, answers run: {len(cache.get('answers', []))}, scrapes cached: {len(cache.get('scrapes', []))}",
        f"- Grounded evidence items: {len(evidence)}",
        f"- Grounded gap explanations: {len(gaps)}",
    ]
    (STAGE_03_OUT / "check.md").write_text("\n".join(check_lines) + "\n", encoding="utf-8")
    print("Stage 03 complete -> check.md = pass")


if __name__ == "__main__":
    main()
