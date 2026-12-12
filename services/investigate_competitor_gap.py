"""Stage 03: Olostep competitor & citation gap investigator.

Reads Stage 01 & Stage 02 outputs, queries Olostep (Map, Search, Scrape, Answer),
caches raw timestamped responses, and synthesizes Evidence[] and GapExplanation[]
with strict source URL traceability.
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from collections import Counter
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from dotenv import load_dotenv
from olostep import Olostep
from llm_fallback import chat_json
from menu_parse import menu_price_facts

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_02_OUT = REPO_ROOT / "stages" / "02_ai-discovery" / "output"
STAGE_03_OUT = REPO_ROOT / "stages" / "03_olostep-investigation" / "output"

IGNORED_MAP_DOMAINS = {"mapbox.com", "apps.mapbox.com", "openstreetmap.org"}
# Olostep refuses these without account approval ("Approval is required to use this feature").
SCRAPE_SKIP_DOMAINS = {"reddit.com", "old.reddit.com"}
TRACKING_PARAMS = {"srsltid", "gclid", "fbclid", "hl", "ref", "ref_src"}
MAP_URL_LIMIT = 25
MAX_SCRAPES = 8
MAX_CITED_SCRAPES = 4


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def canonical_url(url: str) -> str:
    """Drop tracking params and fragments so one page is never scraped twice."""
    try:
        p = urlparse(url.strip())
    except Exception:
        return url.strip()
    query = [
        (k, v)
        for k, v in parse_qsl(p.query, keep_blank_values=True)
        if k.lower() not in TRACKING_PARAMS and not k.lower().startswith("utm_")
    ]
    path = p.path.rstrip("/") or "/"
    return urlunparse((p.scheme, p.netloc.lower(), path, "", urlencode(query), ""))


def search_term(business: dict[str, Any]) -> str:
    """Short category phrase for web searches, e.g. 'Smash burgers & fast-casual restaurant' -> 'smash burgers'."""
    category = str(business.get("category") or "").strip()
    for sep in ("&", ",", "/", "(", " and "):
        category = category.split(sep)[0]
    return category.strip().lower() or "local business"


def area_of(business: dict[str, Any]) -> str:
    return " ".join(p for p in [business.get("neighborhood"), business.get("city")] if p)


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
        host = urlparse(url).hostname or ""
    except Exception:
        return ""
    return host[4:] if host.startswith("www.") else host


def mentions(text: str, name: str) -> bool:
    """Whole-word, case-insensitive match so 'MEG' does not match 'omega'."""
    name = name.strip()
    if not name or not text:
        return False
    return re.search(rf"(?<![\w]){re.escape(name)}(?![\w])", text, re.IGNORECASE) is not None


def scrape_blocked(url: str) -> bool:
    dom = normalize_domain(url)
    return not dom or dom in IGNORED_MAP_DOMAINS or dom in SCRAPE_SKIP_DOMAINS


RATING_RE = re.compile(r"(?<![\d.])([1-5](?:\.\d)?)\s*(?:/|out of)\s*5(?![\d])")
REVIEWS_RE = re.compile(r"([\d][\d,.]*\s*[kK]?\+?)\s*\)?\s*(?:ratings|reviews|Ratings|Reviews)")
PRICE_RE = re.compile(r"(?:Rs\.?|PKR|₨)\s?([\d][\d,]*)")
# "4.4★ rating across 1,306 Google reviews": a directory quoting the rating from elsewhere.
QUOTED_RATING_RE = re.compile(
    r"([1-5](?:\.\d)?)\s*★?\s*(?:rating|stars?)?\s*(?:across|from|with|based on)\s*"
    r"([\d][\d,.]*\s*[kK]?\+?)\s*(Google\s+)?(?:ratings|reviews)",
    re.IGNORECASE,
)
MAX_PLATFORM_PAIRS = 3


def review_count(text: str) -> int | None:
    """'3000+' -> 3000, '3.5k' -> 3500, '1,369' -> 1369."""
    t = text.strip().rstrip("+").replace(",", "").lower()
    try:
        return int(float(t[:-1]) * 1000) if t.endswith("k") else int(float(t))
    except ValueError:
        return None


def listing_facts(markdown: str) -> dict[str, Any]:
    """Comparable facts from a listing page: rating, review count, visible prices.

    A page can carry several counts (an empty "0 reviews" widget next to "4.4★ across 1,306 Google
    reviews"), so the largest count wins and its source is kept.
    """
    candidates: list[tuple[int, float | None, str, str]] = []
    for m in QUOTED_RATING_RE.finditer(markdown):
        n = review_count(m.group(2))
        if n:
            candidates.append((n, float(m.group(1)), m.group(2).strip(), "Google" if m.group(3) else "page"))
    rating = RATING_RE.search(markdown)
    for m in REVIEWS_RE.finditer(markdown):
        n = review_count(m.group(1))
        if n:
            candidates.append((n, float(rating.group(1)) if rating else None, m.group(1).strip(), "platform"))
    best = max(candidates, key=lambda c: c[0]) if candidates else None
    # Count menu items with a price, the same way the fix kit reads the menu. A raw "Rs." count would
    # also pick up deals and the "similar restaurants" strip.
    menu = menu_price_facts(markdown)
    prices = [int(p.replace(",", "")) for p in PRICE_RE.findall(markdown)]
    prices = [p for p in prices if p > 0]
    if menu:
        return {
            "rating": best[1] if best else (float(rating.group(1)) if rating else None),
            "reviewsText": best[2] if best else None,
            "reviews": best[0] if best else None,
            "reviewsSource": best[3] if best else None,
            "pricesVisible": menu["menuItemsPriced"],
            "priceRange": menu["priceRange"],
        }
    return {
        "rating": best[1] if best else (float(rating.group(1)) if rating else None),
        "reviewsText": best[2] if best else None,
        "reviews": best[0] if best else None,
        "reviewsSource": best[3] if best else None,
        "pricesVisible": len(prices),
        "priceRange": [min(prices), max(prices)] if prices else None,
    }


def page_is_about(url: str, title: str, name: str) -> bool:
    """True when a cited page is this business's own listing (by title, or a URL segment starting with its name)."""
    if mentions(title, name):
        return True
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    path = urlparse(url).path.lower()
    return bool(slug) and any(seg.startswith(slug) for seg in path.split("/") if seg)


def compare_platforms(
    client: Olostep,
    business: dict[str, Any],
    ai_results: list[dict[str, Any]],
    rivals: list[str],
    log_request: Any,
) -> list[dict[str, Any]]:
    """On the platforms AI cites most, read the business's own page and its top rival's page side by side."""
    brand_domain = normalize_domain(business["websiteUrl"])
    cited: Counter[str] = Counter()
    answers: Counter[str] = Counter()
    pages: dict[str, list[tuple[str, str]]] = {}
    for r in ai_results:
        in_answer: set[str] = set()
        for cit in r.get("citations", []):
            u = str(cit.get("url", "")).strip()
            dom = normalize_domain(u)
            if not u or dom == brand_domain or scrape_blocked(u):
                continue
            cited[dom] += 1
            in_answer.add(dom)
            pages.setdefault(dom, []).append((canonical_url(u), str(cit.get("title") or "")))
        answers.update(in_answer)

    def pick(dom: str, name: str) -> str | None:
        found = [u for u, t in pages.get(dom, []) if page_is_about(u, t, name)]
        # Prefer the main listing over its /reviews sub-page: it carries the menu and prices.
        found.sort(key=lambda u: ("review" in u, len(u)))
        return found[0] if found else None

    def read(url: str) -> dict[str, Any]:
        print(f"[olostep] Comparing: {url}")
        try:
            sc = client.scrapes.create(url_to_scrape=url, formats=["markdown"], wait_before_scraping=2500)
            log_request("scrapes", getattr(sc, "id", ""), getattr(sc, "credits_consumed", None), url)
            md = getattr(sc, "markdown_content", None) or ""
            return {"id": getattr(sc, "id", ""), "url": url, "chars": len(md), **listing_facts(md), "markdown": md}
        except Exception as exc:
            return {"url": url, "error": str(exc)}

    comparisons: list[dict[str, Any]] = []
    for dom, n in cited.most_common():
        if len(comparisons) >= MAX_PLATFORM_PAIRS:
            break
        own = pick(dom, business["name"])
        rival_name = next((c for c in rivals if pick(dom, c)), None)
        # Skip a rival's own website: "smash burgers" on brimburgers.pk is not the business's page.
        if not own or not rival_name or own == pick(dom, rival_name):
            continue
        comparisons.append(
            {
                "domain": dom,
                "aiCitations": n,
                "aiAnswers": answers[dom],
                "business": {"name": business["name"], **read(own)},
                "competitor": {"name": rival_name, **read(pick(dom, rival_name) or "")},
                "collectedAt": now_iso(),
            }
        )
    return comparisons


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
        if "platformComparisons" not in cache:
            # Cache predates the side-by-side step: add only that (a few scrapes), not a full re-run.
            olostep_key = os.environ.get("OLOSTEP_API_KEY", "").strip()
            if olostep_key:
                def log_cached(endpoint: str, request_id: Any, credits: Any = None, target: str = "") -> None:
                    cache.setdefault("requests", []).append(
                        {"endpoint": endpoint, "id": str(request_id or ""), "credits": credits,
                         "target": target, "collectedAt": now_iso()}
                    )

                cache["platformComparisons"] = compare_platforms(
                    Olostep(api_key=olostep_key), business, ai_results,
                    cache.get("competitorsInvestigated") or [], log_cached,
                )
                cache_path.write_text(json.dumps(cache, indent=2), encoding="utf-8")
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
            # One row per Olostep API call: endpoint, request id, credits (when the API reports them).
            "requests": [],
        }

        def log_request(endpoint: str, request_id: Any, credits: Any = None, target: str = "") -> None:
            cache["requests"].append(
                {
                    "endpoint": endpoint,
                    "id": str(request_id or ""),
                    "credits": credits,
                    "target": target,
                    "collectedAt": now_iso(),
                }
            )

        term = search_term(business)
        area = area_of(business)
        brand_domain = normalize_domain(business["websiteUrl"])

        # 1. Olostep Map on target business website
        print(f"[olostep] Mapping {business['websiteUrl']} ...")
        try:
            sitemap = client.maps.create(url=business["websiteUrl"], top_n=MAP_URL_LIMIT)
            urls: list[str] = []
            for u in sitemap.urls():
                urls.append(str(u))
                if len(urls) >= MAP_URL_LIMIT:
                    break
            log_request("maps", sitemap.id, target=business["websiteUrl"])
            cache["map"] = {
                "id": sitemap.id,
                "url": business["websiteUrl"],
                "urlsCount": max(len(urls), int(getattr(sitemap, "initial_urls_count", 0) or 0)),
                "urls": urls,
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
            top_comps = [str(c) for c in business.get("competitors", [])][:4]
        cache["competitorsInvestigated"] = top_comps

        # 2. Olostep Searches: the category in this area, the business itself, and its top rivals
        search_queries = [f"best {term} {area}".strip()]
        if top_comps:
            search_queries.append(f"{top_comps[0]} {area} reviews menu")
        search_queries.append(f"{business['name']} {area} {term}")
        if len(top_comps) > 1:
            search_queries.append(f"{top_comps[1]} {area} {term}")

        # Candidate pages to scrape, keyed by canonical URL so tracking params never cause repeats.
        candidates: dict[str, dict[str, str]] = {}

        def add_candidate(url: str, title: str, origin: str) -> None:
            if not url or scrape_blocked(url):
                return
            key = canonical_url(url)
            if key not in candidates:
                candidates[key] = {"url": key, "title": title or normalize_domain(url), "origin": origin}

        # Pages the AI engines themselves cited in Stage 02, most-cited domains first.
        cited_by_domain: Counter[str] = Counter()
        answers_by_domain: Counter[str] = Counter()
        first_citation: dict[str, dict[str, str]] = {}
        for r in ai_results:
            answers_by_domain.update(
                {normalize_domain(str(c.get("url", ""))) for c in r.get("citations", []) if c.get("url")}
            )
            for cit in r.get("citations", []):
                u = str(cit.get("url", "")).strip()
                if not u or scrape_blocked(u):
                    continue
                dom = normalize_domain(u)
                if dom == brand_domain:
                    continue
                cited_by_domain[dom] += 1
                first_citation.setdefault(dom, {"url": u, "title": str(cit.get("title") or dom)})
        # "citations" counts links; "answers" counts the distinct AI answers that linked the site at least once.
        cache["aiCitedDomains"] = [
            {"domain": d, "citations": n, "answers": answers_by_domain[d]} for d, n in cited_by_domain.most_common(15)
        ]

        for q in search_queries:
            print(f"[olostep] Searching: {q}")
            try:
                sr = client.searches.create(query=q, limit=6)
                log_request("searches", getattr(sr, "id", ""), getattr(sr, "credits_consumed", None), q)
                parsed_links: list[dict[str, Any]] = []
                for link in getattr(sr, "links", None) or []:
                    get = link.get if isinstance(link, dict) else (lambda k, _l=link: getattr(_l, k, None))
                    u, title, desc = get("url"), get("title"), get("description")
                    if not u:
                        continue
                    parsed_links.append(
                        {"url": canonical_url(str(u)), "title": str(title or ""), "description": str(desc or "")}
                    )
                    add_candidate(str(u), str(title or ""), f"search:{q}")
                cache["searches"].append(
                    {"id": getattr(sr, "id", ""), "query": q, "links": parsed_links, "collectedAt": now_iso()}
                )
            except Exception as exc:
                cache["searches"].append(
                    {"query": q, "links": [], "error": str(exc), "collectedAt": now_iso()}
                )

        # 3. Olostep Answers: sourced synthesis of why rivals get recommended
        if top_comps:
            rivals = ", ".join(top_comps[:3])
            answer_tasks = [
                (
                    f"Why are {rivals} frequently recommended for {term} in {area}, and what web directories, "
                    f"review platforms, or local guides cite them compared to {business['name']} ({business['websiteUrl']})?"
                ),
                (
                    f"Compare the online presence, menu transparency, pricing visibility, and review footprint of "
                    f"{business['name']} ({business['websiteUrl']}) vs {' and '.join(top_comps[:2])} in {business['city']}."
                ),
            ]
        else:
            answer_tasks = [
                (
                    f"Which businesses are most often recommended for {term} in {area}, and which web directories, "
                    f"review platforms, or local guides cite them? How does {business['name']} ({business['websiteUrl']}) compare?"
                )
            ]
        for task in answer_tasks:
            print(f"[olostep] Answer: {task[:80]}...")
            try:
                ans = client.answers.create(task=task)
                log_request("answers", getattr(ans, "id", ""), None, task[:120])
                sources = [str(s) for s in (getattr(ans, "sources", None) or []) if s]
                cache["answers"].append(
                    {
                        "id": getattr(ans, "id", ""),
                        "task": task,
                        "jsonContent": getattr(ans, "json_content", None),
                        "sources": sources,
                        "collectedAt": now_iso(),
                    }
                )
                for src_url in sources:
                    add_candidate(src_url, normalize_domain(src_url), "olostep-answer")
            except Exception as exc:
                cache["answers"].append(
                    {"task": task, "error": str(exc), "sources": [], "collectedAt": now_iso()}
                )

        # 4. Olostep Scrapes: business site, the pages AI cites most, then search/answer finds.
        #    One page per domain keeps credits on distinct sources.
        scrape_targets = [
            {"url": business["websiteUrl"], "title": f"{business['name']} Official Website", "origin": "business-site"}
        ]
        used_domains = {brand_domain}
        for dom, _n in cited_by_domain.most_common():
            if len(scrape_targets) > MAX_CITED_SCRAPES:
                break
            if dom in used_domains:
                continue
            used_domains.add(dom)
            cit = first_citation[dom]
            scrape_targets.append({"url": canonical_url(cit["url"]), "title": cit["title"], "origin": "ai-citation"})
        for item in candidates.values():
            if len(scrape_targets) >= MAX_SCRAPES:
                break
            dom = normalize_domain(item["url"])
            if dom in used_domains:
                continue
            used_domains.add(dom)
            scrape_targets.append(item)

        for target in scrape_targets:
            u = target["url"]
            print(f"[olostep] Scraping: {u}")
            try:
                sc = client.scrapes.create(
                    url_to_scrape=u,
                    formats=["markdown"],
                    wait_before_scraping=2500,
                )
                log_request("scrapes", getattr(sc, "id", ""), getattr(sc, "credits_consumed", None), u)
                md = getattr(sc, "markdown_content", None) or ""
                dom = normalize_domain(u)
                cache["scrapes"].append(
                    {
                        "id": getattr(sc, "id", ""),
                        "url": u,
                        "domain": dom,
                        "title": target.get("title", ""),
                        "origin": target.get("origin", ""),
                        "aiCitations": cited_by_domain.get(dom, 0),
                        "aiAnswers": answers_by_domain.get(dom, 0),
                        "mentionsBusiness": mentions(md, business["name"]),
                        "competitorsMentioned": [c for c in top_comps if mentions(md, c)],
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

        # 5. Same platform, side by side: the business's own listing vs its top rival's.
        cache["platformComparisons"] = compare_platforms(client, business, ai_results, top_comps, log_request)

        cache_path.write_text(json.dumps(cache, indent=2), encoding="utf-8")
        print(f"[olostep] Cached raw evidence -> {cache_path}")

    # 5. Synthesize strict Evidence[] and GapExplanation[] from Olostep cache via LLM

    brand_domain = normalize_domain(business["websiteUrl"])
    top_comps = cache.get("competitorsInvestigated") or [
        str(c.get("name")) for c in visibility_summary.get("competitorPressure", [])[:4] if c.get("name")
    ]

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
    lost_label = f"Queries where {business['name']} lost or ranked behind competitors"
    if not losing_queries:
        # The business ranked first everywhere: explain what keeps rivals in the same answers instead.
        lost_label = (
            f"{business['name']} ranked first in every answer below, but these competitors were named alongside it"
        )
        losing_queries = [
            {
                "queryId": r["queryId"],
                "queryText": r["queryText"],
                "engine": r.get("engine"),
                "position": r.get("position"),
                "competitors": r.get("competitors", []),
            }
            for r in ai_results
            if r.get("competitors")
        ]

    compact_comparisons = [
        {
            "platform": pc["domain"],
            "aiCitations": pc["aiCitations"],
            "aiAnswers": pc.get("aiAnswers"),
            **{
                side: {k: pc[side].get(k) for k in ("name", "url", "rating", "reviews", "pricesVisible", "priceRange", "error")}
                for side in ("business", "competitor")
            },
        }
        for pc in cache.get("platformComparisons", [])
    ]

    compact_scrapes = [
        {
            "url": s["url"],
            "domain": s["domain"],
            "title": s.get("title", ""),
            "origin": s.get("origin", ""),
            "markdownLength": s.get("markdownLength", 0),
            "aiCitations": s.get("aiCitations", 0),
            "mentionsBusiness": s.get("mentionsBusiness"),
            "competitorsMentioned": s.get("competitorsMentioned", []),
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

{lost_label}:
{json.dumps(losing_queries, indent=2)}

Olostep Map of {business['websiteUrl']}:
{json.dumps(cache.get('map'), indent=2)}

Olostep Search Links:
{json.dumps(cache.get('searches'), indent=2)[:4000]}

Olostep Answers Synthesis:
{json.dumps(cache.get('answers'), indent=2)[:3500]}

Olostep Scraped Pages:
{json.dumps(compact_scrapes, indent=2)}

Same platform, side by side ({business['name']}'s own listing vs its top rival's, read by Olostep):
{json.dumps(compact_comparisons, indent=2)}

RULES:
1. EVERY evidence item and every gap explanation MUST cite ONLY real URLs present in the Olostep Map, Search Links, Answers sources, or Scraped Pages above. NEVER invent a URL.
2. Each scraped page lists `mentionsBusiness` and `competitorsMentioned` (checked against the full page text) and `aiCitations` (how many links AI answers gave to that domain; `aiAnswers` is how many distinct answers cited it). Do not claim {business['name']} is absent from a page where `mentionsBusiness` is true.
2b. When comparing ratings, review counts or visible prices, use ONLY the side-by-side numbers above. Never say a rival has more reviews or a better rating than the numbers show.
3. NEVER overclaim definitive causality from suggestive sources; use "likely reason" in `interpretation` when explaining why competitors rank higher.
4. Produce 6-10 `evidence` items covering the business site (`{brand_domain}`), winning competitors ({', '.join(top_comps) or 'any competitor named above'}), and third-party directories/guides/discussions.
5. Produce 3-5 `gapExplanations` tying specific losing queries and winning competitors to the Olostep evidence.
5b. Write `claim`, `problem`, `interpretation` and `recommended_action` in plain words a restaurant owner uses. Never use: SEO, optimization, optimize, aggregator, authority, organic, intent, schema, crawl, footprint, leverage, highlight, visibility, "recommendation tools" (say "AI"). `recommended_action` is one sentence of at most 20 words that the owner or their staff can act on. Never claim what competitors display, promote, offer or do (deals, social media, delivery reliability) unless a scraped page or side-by-side number above shows it; otherwise name the page that ranks the rival above {business['name']}.
6. Return ONLY valid JSON with keys `evidence` and `gapExplanations`:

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
      "lostTo": "<competitor name(s)>",
      "queryId": "<query id from above>",
      "queryText": "<query text from above>",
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

    raw = chat_json(
        [
            {
                "role": "system",
                "content": "Return strict valid JSON only. Cite only URLs present in the Olostep evidence provided.",
            },
            {"role": "user", "content": synthesis_prompt},
        ]
    )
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
    for pc in cache.get("platformComparisons", []):
        for side in ("business", "competitor"):
            if pc[side].get("url") and not pc[side].get("error"):
                valid_urls.add(pc[side]["url"].rstrip("/"))

    for s in list(valid_urls):
        valid_urls.add(canonical_url(s).rstrip("/"))

    def is_grounded(url: str) -> bool:
        clean = url.strip().rstrip("/")
        if len(clean) <= 12:
            return False
        if clean in valid_urls or canonical_url(clean).rstrip("/") in valid_urls:
            return True
        return any(clean.startswith(v) or v.startswith(clean) for v in valid_urls if len(v) > 12)

    evidence = [e for e in evidence if is_grounded(str(e.get("sourceUrl", "")))]
    for g in gaps:
        g["evidence"] = [ev for ev in g.get("evidence", []) if is_grounded(str(ev.get("url", "")))]
    dropped = [g.get("id", "?") for g in gaps if not g["evidence"]]
    if dropped:
        print(f"[stage03] Dropped gap explanations with no grounded URL: {', '.join(dropped)}")
    gaps = [g for g in gaps if g["evidence"]]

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
    requests = cache.get("requests", [])
    if requests:
        by_endpoint = Counter(r["endpoint"] for r in requests)
        credits = sum(r["credits"] for r in requests if isinstance(r.get("credits"), (int, float)))
        check_lines.append(
            "- Olostep API calls: "
            + ", ".join(f"{n} {ep}" for ep, n in sorted(by_endpoint.items()))
            + (f" ({credits:g} credits reported by searches + scrapes)" if credits else "")
        )
        check_lines.append("- Request ids: " + ", ".join(r["id"] for r in requests if r.get("id")))
    (STAGE_03_OUT / "check.md").write_text("\n".join(check_lines) + "\n", encoding="utf-8")
    print("Stage 03 complete -> check.md = pass")


if __name__ == "__main__":
    main()
