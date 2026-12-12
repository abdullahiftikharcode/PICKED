"""AI fix kit: ready-to-publish files that make a business's menu and prices readable by AI.

Stage 03 showed where AI looks (Olostep /maps of the site, /scrapes of the pages AI cites). This step
turns that into something the owner can publish today:

1. The menu and prices are read from the business's own delivery listing, which Olostep already scraped
   in Stage 03 (platformComparisons[].business.markdown). No model call: the listing is parsed in code.
2. Menu items are matched to the website's own product pages found by Olostep /maps.
3. Olostep /scrapes checks a few of those product pages to show whether AI can see a price there today.
4. Three files are written: schema.org JSON-LD for the homepage, llms.txt for the site root, and a plain
   HTML menu page that needs no JavaScript.

Output: stages/05_action-plan-and-dashboard/output/fix-kit.json (read by build_action_plan.py).
Run: python services/build_fix_kit.py [--refresh]   (--refresh re-checks the product pages with Olostep)
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from dotenv import load_dotenv
from menu_parse import PRICE_RE, parse_menu

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_01_OUT = REPO_ROOT / "stages" / "01_business-and-intents" / "output"
STAGE_02_OUT = REPO_ROOT / "stages" / "02_ai-discovery" / "output"
STAGE_03_OUT = REPO_ROOT / "stages" / "03_olostep-investigation" / "output"
STAGE_05_OUT = REPO_ROOT / "stages" / "05_action-plan-and-dashboard" / "output"
OUT_PATH = STAGE_05_OUT / "fix-kit.json"

TEL_RE = re.compile(r"tel:\s*([+\d][\d\s-]{6,}\d)")
PRODUCT_PAGES_TO_CHECK = 2
MAX_CRAWL_PAGES = 40
STOP_WORDS = {"the", "a", "an", "and", "with", "original", "new"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def human_date(iso: str) -> str:
    """'2026-12-12T18:24:01+00:00' -> '12 Dec 2026'."""
    try:
        d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        return f"{d.day} {d.strftime('%b %Y')}"
    except ValueError:
        return iso[:10]


def domain_of(url: str) -> str:
    host = urlparse(url).netloc.lower()
    return host[4:] if host.startswith("www.") else host


def tokens(text: str) -> set[str]:
    text = text.lower().replace(".", "").replace("&", " ")
    return {t for t in re.split(r"[^a-z0-9]+", text) if t and t not in STOP_WORDS}


def product_slug_tokens(url: str) -> set[str]:
    slug = urlparse(url).path.rstrip("/").split("/")[-1]
    slug = re.sub(r"-\d{4,}$", "", slug)  # drop the shop's numeric id suffix
    return tokens(slug)


def match_product_urls(menu: list[dict[str, Any]], urls: list[str]) -> int:
    """Attach the website's own product page to the menu item it names, one page per item. Returns matches.

    A page matches when its slug and the item name share all the words of the shorter one (at least two
    words, or an exact match). Closest pairs are assigned first, so "Hulk Sheikh" takes /hulk-sheikh and
    "Skinny Hulk Sheikh" does not borrow it.
    """
    products = [(u, product_slug_tokens(u)) for u in urls if "/product/" in u]
    items = [item for section in menu for item in section["items"]]
    pairs = []
    for idx, item in enumerate(items):
        name_tokens = tokens(item["name"])
        for url, slug_tokens in products:
            if not slug_tokens or not name_tokens:
                continue
            small, big = sorted((slug_tokens, name_tokens), key=len)
            if small == big or (len(small) >= 2 and small <= big):
                pairs.append((len(slug_tokens ^ name_tokens), -len(slug_tokens), idx, url))
    used_items: set[int] = set()
    used_urls: set[str] = set()
    for _, _, idx, url in sorted(pairs):
        if idx in used_items or url in used_urls:
            continue
        items[idx]["url"] = url
        used_items.add(idx)
        used_urls.add(url)
    return len(used_items)


def listing_contact(markdown: str) -> dict[str, str]:
    """Phone and street address as printed on a directory listing, when present."""
    out: dict[str, str] = {}
    tel = TEL_RE.search(markdown)
    if tel:
        out["telephone"] = re.sub(r"\s+", " ", tel.group(1)).strip()
    loc = re.search(r"##\s*Location\s*\n+\s*([^\n#\[!]{8,120})", markdown)
    if loc:
        out["streetAddress"] = loc.group(1).strip()
    return out


def crawl_own_site(url: str) -> dict[str, Any] | None:
    """Olostep /crawls: read every page of the website the way an AI crawler would.

    Returns per-page text length and visible prices, so the kit can say how many pages show a price
    instead of guessing from two samples.
    """
    key = os.environ.get("OLOSTEP_API_KEY", "").strip()
    if not key:
        return None
    from olostep import Olostep

    client = Olostep(api_key=key)
    print(f"[olostep] Crawling {url} (up to {MAX_CRAWL_PAGES} pages)")
    crawl = client.crawls.create(start_url=url, max_pages=MAX_CRAWL_PAGES, include_subdomain=True)
    pages: list[dict[str, Any]] = []
    for page in crawl.pages():
        if getattr(page, "is_external", False):
            continue
        entry: dict[str, Any] = {"url": page.url}
        try:
            result = page.retrieve(formats=["markdown"])
            md = getattr(result, "markdown_content", None) or ""
            entry["chars"] = len(md)
            entry["pricesVisible"] = len([p for p in PRICE_RE.findall(md) if int(p.replace(",", "")) > 0])
        except Exception as exc:  # a page Olostep could not read still counts as crawled
            entry["error"] = str(exc)[:200]
            entry["chars"] = 0
            entry["pricesVisible"] = 0
        pages.append(entry)
    read = [p for p in pages if not p.get("error")]
    chars = sorted(p["chars"] for p in read)
    product = [p for p in read if "/product/" in p["url"]]
    print(f"[olostep] Crawl {crawl.id}: {len(pages)} pages, {len([p for p in read if p['pricesVisible']])} show a price")
    return {
        "id": crawl.id,
        "startUrl": url,
        "pagesCrawled": len(pages),
        "pagesRead": len(read),
        "pagesWithPrices": len([p for p in read if p["pricesVisible"]]),
        "productPagesRead": len(product),
        "productPagesWithPrices": len([p for p in product if p["pricesVisible"]]),
        "medianChars": chars[len(chars) // 2] if chars else 0,
        "pages": pages,
        "collectedAt": now_iso(),
    }


def quick_wins(business: dict[str, Any], comparisons: list[dict[str, Any]], total_answers: int) -> list[dict[str, Any]]:
    """Fixes the owner can make from a phone, no developer: read off the listings Olostep scraped."""
    name = business["name"]
    wins: list[dict[str, Any]] = []
    for c in comparisons:
        own, rival = c["business"], c["competitor"]
        md = own.get("markdown") or ""
        dom, answers = c["domain"], c.get("aiAnswers")
        cited = (
            f"AI used {dom} as a source in {answers} of the {total_answers} answers PICKED checked."
            if answers and total_answers
            else f"AI linked to {dom} {c['aiCitations']} times."
        )
        if re.search(r"(?i)claim (this business|" + re.escape(name) + r")|is this your business\?", md):
            wins.append({
                "id": f"claim-{dom}",
                "title": f"Claim your {dom} listing",
                "why": f"{cited} The page offers a free claim, so you can fix the details AI reads there and reply to reviews.",
                "url": own.get("url"),
                "domain": dom,
            })
        if re.search(r"(?i)no menu photos", md):
            wins.append({
                "id": f"photos-{dom}",
                "title": f"Add menu photos to {dom}",
                "why": f"Your listing there says \"No menu photos yet\"." + ("" if any(w["domain"] == dom for w in wins) else f" {cited}"),
                "url": own.get("url"),
                "domain": dom,
            })
        if (
            own.get("reviewsSource") == rival.get("reviewsSource")
            and own.get("reviews") and rival.get("reviews")
            and rival["reviews"] > own["reviews"] * 1.5
        ):
            source = "Google reviews" if own.get("reviewsSource") == "Google" else f"{dom} ratings"
            wins.append({
                "id": f"reviews-{dom}",
                "title": f"Ask regulars for {source}",
                "why": ("" if any(w["domain"] == dom for w in wins) else f"{cited} ") + f"{dom} shows {rival['name']} with {rival['reviews']:,} {source} and {name} with {own['reviews']:,}. A card at the counter with a review link closes this gap over time.",
                "url": None,
                "domain": dom,
            })
    return wins


def developer_message(business: dict[str, Any], site: str, items: int) -> str:
    """WhatsApp message the owner can send to whoever manages the website, with the files after it."""
    return (
        f"Assalam o alaikum! Please add these 3 files to {site} so AI assistants can read our menu and prices "
        f"({items} items):\n"
        f"1. {business['id']}-menu.jsonld: paste inside a <script type=\"application/ld+json\"> tag in the homepage <head>.\n"
        f"2. llms.txt: upload to the site root so it opens at https://{site}/llms.txt\n"
        f"3. menu.html: publish at https://{site}/menu and link it from the homepage.\n"
        f"I am sending the files right after this message. Shukriya!"
    )


def check_product_pages(urls: list[str]) -> list[dict[str, Any]]:
    """Ask Olostep to read a few of the website's own product pages: is a price visible to a machine?"""
    key = os.environ.get("OLOSTEP_API_KEY", "").strip()
    if not key or not urls:
        return []
    from olostep import Olostep

    client = Olostep(api_key=key)
    checks = []
    for url in urls[:PRODUCT_PAGES_TO_CHECK]:
        print(f"[olostep] Checking product page: {url}")
        try:
            sc = client.scrapes.create(url_to_scrape=url, formats=["markdown"], wait_before_scraping=2500)
            md = getattr(sc, "markdown_content", None) or ""
            checks.append(
                {
                    "url": url,
                    "scrapeId": getattr(sc, "id", ""),
                    "chars": len(md),
                    "pricesVisible": len([p for p in PRICE_RE.findall(md) if int(p.replace(",", "")) > 0]),
                    "collectedAt": now_iso(),
                }
            )
        except Exception as exc:  # one failed page should not sink the kit
            checks.append({"url": url, "error": str(exc), "pricesVisible": 0, "collectedAt": now_iso()})
    return checks


def price_text(item: dict[str, Any]) -> str:
    if item.get("price") is None:
        return "Price on request"
    return f"{'from ' if item.get('priceFrom') else ''}Rs. {item['price']:,}"


def build_jsonld(business: dict[str, Any], menu: list[dict[str, Any]], contact: dict[str, str], listing_url: str) -> dict[str, Any]:
    def offer(item: dict[str, Any]) -> dict[str, Any] | None:
        if item.get("price") is None:
            return None
        if item.get("priceFrom"):
            return {
                "@type": "Offer",
                "priceCurrency": "PKR",
                "priceSpecification": {"@type": "PriceSpecification", "minPrice": item["price"], "priceCurrency": "PKR"},
            }
        return {"@type": "Offer", "price": item["price"], "priceCurrency": "PKR"}

    address: dict[str, Any] = {
        "@type": "PostalAddress",
        "addressLocality": business.get("city", ""),
    }
    if business.get("countryCode"):
        address["addressCountry"] = business["countryCode"]
    if contact.get("streetAddress"):
        address["streetAddress"] = contact["streetAddress"]
    elif business.get("neighborhood"):
        address["streetAddress"] = business["neighborhood"]

    restaurant: dict[str, Any] = {
        "@context": "https://schema.org",
        "@type": "Restaurant",
        "name": business["name"],
        "url": business["websiteUrl"],
        "description": business.get("description", ""),
        "servesCuisine": business.get("category", ""),
        "address": address,
        "currenciesAccepted": "PKR",
        "sameAs": [listing_url],
        "hasMenu": {
            "@type": "Menu",
            "name": f"{business['name']} menu",
            "hasMenuSection": [
                {
                    "@type": "MenuSection",
                    "name": section["section"],
                    "hasMenuItem": [
                        {
                            k: v
                            for k, v in {
                                "@type": "MenuItem",
                                "name": item["name"],
                                "description": item.get("description") or None,
                                "url": item.get("url"),
                                "offers": offer(item),
                            }.items()
                            if v
                        }
                        for item in section["items"]
                    ],
                }
                for section in menu
            ],
        },
    }
    if contact.get("telephone"):
        restaurant["telephone"] = contact["telephone"]
    return restaurant


def build_llms_txt(
    business: dict[str, Any],
    menu: list[dict[str, Any]],
    contact: dict[str, str],
    listing_url: str,
    ratings: list[str],
) -> str:
    area = ", ".join(x for x in (business.get("neighborhood"), business.get("city")) if x)
    out = [f"# {business['name']}", "", f"> {business.get('description', '').strip()}", ""]
    out += ["## Key facts", ""]
    out.append(f"- Area: {area}")
    if contact.get("streetAddress"):
        out.append(f"- Address: {contact['streetAddress']}")
    if contact.get("telephone"):
        out.append(f"- Phone: {contact['telephone']}")
    out.append(f"- Website and online ordering: {business['websiteUrl']}")
    out.append(f"- Delivery: {listing_url}")
    priced = [i["price"] for s in menu for i in s["items"] if i.get("price")]
    if priced:
        out.append(f"- Prices: Rs. {min(priced):,} to Rs. {max(priced):,} (PKR)")
    out += [f"- Rating: {r}" for r in ratings]
    out += ["", "## Menu", ""]
    for section in menu:
        out.append(f"### {section['section']}")
        out.append("")
        for item in section["items"]:
            name = f"[{item['name']}]({item['url']})" if item.get("url") else item["name"]
            desc = f": {item['description']}" if item.get("description") else ""
            out.append(f"- {name}, {price_text(item)}{desc}")
        out.append("")
    return "\n".join(out).rstrip() + "\n"


def build_menu_html(business: dict[str, Any], menu: list[dict[str, Any]], jsonld: dict[str, Any], updated: str) -> str:
    e = html.escape
    rows = []
    for section in menu:
        rows.append(f"  <section>\n    <h2>{e(section['section'])}</h2>\n    <ul>")
        for item in section["items"]:
            name = (
                f'<a href="{e(item["url"])}">{e(item["name"])}</a>' if item.get("url") else e(item["name"])
            )
            desc = f"<br><small>{e(item['description'])}</small>" if item.get("description") else ""
            rows.append(f"      <li><strong>{name}</strong>: {e(price_text(item))}{desc}</li>")
        rows.append("    </ul>\n  </section>")
    area = ", ".join(x for x in (business.get("neighborhood"), business.get("city")) if x)
    return "\n".join(
        [
            "<!doctype html>",
            '<html lang="en">',
            "<head>",
            '  <meta charset="utf-8">',
            '  <meta name="viewport" content="width=device-width, initial-scale=1">',
            f"  <title>{e(business['name'])} menu and prices, {e(area)}</title>",
            f'  <meta name="description" content="{e(business["name"])} full menu with prices in PKR, {e(area)}.">',
            '  <script type="application/ld+json">',
            json.dumps(jsonld, indent=2, ensure_ascii=False),
            "  </script>",
            "</head>",
            "<body>",
            f"  <h1>{e(business['name'])} menu and prices</h1>",
            f"  <p>{e(area)}. Prices in Pakistani rupees, updated {e(updated[:10])}.</p>",
            *rows,
            "</body>",
            "</html>",
            "",
        ]
    )


def main() -> None:
    refresh = "--refresh" in sys.argv
    business = json.loads((STAGE_01_OUT / "business.json").read_text(encoding="utf-8"))
    cache = json.loads((STAGE_03_OUT / "olostep-cache.json").read_text(encoding="utf-8"))
    comparisons = cache.get("platformComparisons") or []

    # The listing with the most menu prices is the menu source (the delivery app, in practice).
    source_pair = max(
        (c for c in comparisons if (c["business"].get("markdown") or "")),
        key=lambda c: c["business"].get("pricesVisible") or 0,
        default=None,
    )
    if not source_pair or not source_pair["business"].get("pricesVisible"):
        print("No listing with menu prices in Stage 03; fix kit skipped.")
        OUT_PATH.unlink(missing_ok=True)
        return
    source = source_pair["business"]
    menu = parse_menu(source["markdown"])
    if not menu:
        print("Could not read a menu from the listing; fix kit skipped.")
        OUT_PATH.unlink(missing_ok=True)
        return

    map_urls = (cache.get("map") or {}).get("urls") or []
    product_urls = [u for u in map_urls if "/product/" in u]
    matched = match_product_urls(menu, map_urls)

    # Contact details: from any of the business's own directory listings that print them.
    contact: dict[str, str] = {}
    for c in comparisons:
        for k, v in listing_contact(c["business"].get("markdown") or "").items():
            contact.setdefault(k, v)

    ratings = []
    for c in comparisons:
        b = c["business"]
        if b.get("rating") and b.get("reviews"):
            what = "Google reviews quoted on" if b.get("reviewsSource") == "Google" else "ratings on"
            ratings.append(f"{b['rating']}/5 from {b.get('reviewsText') or b['reviews']} {what} {c['domain']}")

    ai_results_path = STAGE_02_OUT / "ai-results.json"
    total_answers = len(json.loads(ai_results_path.read_text(encoding="utf-8"))) if ai_results_path.exists() else 0

    previous = json.loads(OUT_PATH.read_text(encoding="utf-8")) if OUT_PATH.exists() else {}
    checks = (previous.get("ownSite") or {}).get("checks") or []
    if refresh or not checks:
        # Check the pages of the best-known items first: they are the ones customers ask about.
        linked = [i["url"] for s in menu for i in s["items"] if i.get("url")]
        to_check = list(dict.fromkeys(linked + product_urls))
        checks = check_product_pages(to_check) or checks

    crawl = (previous.get("ownSite") or {}).get("crawl")
    if refresh or not crawl:
        try:
            crawl = crawl_own_site(business["websiteUrl"]) or crawl
        except Exception as exc:  # the kit still works from the map and the two checks
            print(f"[olostep] Crawl failed: {exc}")

    generated = now_iso()
    jsonld = build_jsonld(business, menu, contact, source["url"])
    items_count = sum(len(s["items"]) for s in menu)
    site = domain_of(business["websiteUrl"])
    kit = {
        "generatedAt": generated,
        "source": {
            "url": source["url"],
            "domain": source_pair["domain"],
            "rating": source.get("rating"),
            "reviews": source.get("reviews"),
            "scrapeId": source.get("id", ""),
        },
        "ownSite": {
            "url": business["websiteUrl"],
            "pagesMapped": len(map_urls),
            "productPages": len(product_urls),
            "productPagesChecked": (crawl or {}).get("productPagesRead") or len([c for c in checks if not c.get("error")]),
            "productPagesWithPrices": (crawl or {}).get("productPagesWithPrices", 0)
            if (crawl or {}).get("productPagesRead")
            else len([c for c in checks if c.get("pricesVisible")]),
            "itemsLinkedToProductPages": matched,
            "checks": checks,
            "crawl": crawl,
        },
        "quickWins": quick_wins(business, comparisons, total_answers),
        "developerMessage": developer_message(business, site, items_count),
        "menu": [
            {"section": s["section"], "items": [{k: v for k, v in i.items() if k != "priceFrom" or v} for i in s["items"]]}
            for s in menu
        ],
        "files": [
            {
                "id": "jsonld",
                "filename": f"{business['id']}-menu.jsonld",
                "title": "Menu file for Google and AI",
                "description": f"Your {items_count} menu items and prices in the format Google and AI assistants read best.",
                "language": "json",
                "content": json.dumps(jsonld, indent=2, ensure_ascii=False),
                "whereToPut": f'Paste it inside a <script type="application/ld+json"> tag in the <head> of {site}\'s homepage. Most site builders have a "custom code" or "header scripts" box for this.',
            },
            {
                "id": "llms",
                "filename": "llms.txt",
                "title": "AI summary file",
                "description": "A short text about your restaurant, your ratings and your full menu, written for AI assistants to read.",
                "language": "markdown",
                "content": build_llms_txt(business, menu, contact, source["url"], ratings),
                "whereToPut": f"Upload it to the site root so it opens at https://{site}/llms.txt.",
            },
            {
                "id": "menu-html",
                "filename": "menu.html",
                "title": "Simple menu page",
                "description": "One plain page with every item and price, so AI can read your menu even when your shop pages do not load for it.",
                "language": "html",
                "content": build_menu_html(business, menu, jsonld, generated),
                "whereToPut": f"Publish it as {site}/menu and link to it from the homepage, so AI crawlers that do not run JavaScript can read your prices.",
            },
        ],
        "notes": [
            f"Items and prices were read from {business['name']}'s own {source_pair['domain']} listing by Olostep on {human_date(source_pair.get('collectedAt') or generated)}. Delivery prices can differ from in-store prices: check them before publishing.",
            "Ratings appear as text with their source. They are not added as review markup, because Google does not allow review markup for ratings collected on other sites.",
        ],
    }
    STAGE_05_OUT.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(kit, indent=2, ensure_ascii=False), encoding="utf-8")
    priced = sum(1 for s in menu for i in s["items"] if i.get("price") is not None)
    print(
        f"Fix kit: {items_count} items in {len(menu)} sections ({priced} priced), "
        f"{matched} linked to {len(product_urls)} product pages; "
        f"{kit['ownSite']['productPagesWithPrices']}/{kit['ownSite']['productPagesChecked']} checked product pages show a price."
    )


if __name__ == "__main__":
    main()
