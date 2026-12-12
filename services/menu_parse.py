"""Menu and price parsing shared by Stage 03 (side-by-side listings) and Stage 05 (AI fix kit).

One parser, so every page that counts a listing's prices gets the same number.
"""

from __future__ import annotations

import re
from typing import Any

# "Rs. 1,575", "from Rs. 855", or a sale line "from Rs. 670.50Rs. 745" (sale price, then the regular one).
_CUR = r"(?:Rs\.?|PKR|₨)\s?"
PRICE_LINE_RE = re.compile(
    rf"^(from\s+)?{_CUR}([\d][\d,]*)(?:\.\d+)?(?:\s*{_CUR}([\d][\d,]*)(?:\.\d+)?)?\s*$", re.IGNORECASE
)
PRICE_RE = re.compile(r"(?:Rs\.?|PKR|₨)\s?([\d][\d,]*)")
# Listing sections that are not part of the menu.
NOT_MENU = re.compile(r"(?i)deals|similar|fellow|reviews?|ratings?|popular|picked for you|about|info")


def parse_menu(markdown: str) -> list[dict[str, Any]]:
    """Delivery-listing markdown -> [{section, items: [{name, description, price, priceFrom}]}].

    The listing uses setext headings for sections ("Burgers" over "-------") and
    "*   ### Item" bullets followed by a "Rs. 1,575" or "from Rs. 855" line and a description.
    """
    lines = [ln.rstrip() for ln in markdown.split("\n")]
    sections: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    seen: set[str] = set()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        nxt = lines[i + 1].strip() if i + 1 < len(lines) else ""
        if line and re.fullmatch(r"-{3,}", nxt) and not line.startswith(("*", "#", "!")):
            current = None if NOT_MENU.search(line) else {"section": line, "items": []}
            if current is not None:
                sections.append(current)
            i += 2
            continue
        item = re.match(r"^\*?\s*###\s+(.+)$", line)
        if item and current is not None:
            name = item.group(1).strip()
            price: int | None = None
            price_from = False
            description = ""
            j = i + 1
            while j < len(lines) and j < i + 12:
                text = lines[j].strip()
                after = lines[j + 1].strip() if j + 1 < len(lines) else ""
                # Stop at the next item or at the next section heading (the line above its dashes).
                if re.match(r"^\*?\s*###\s+", text) or (text and re.fullmatch(r"-{3,}", after)):
                    break
                m = PRICE_LINE_RE.match(text)
                if m and price is None:
                    # On a sale line keep the regular price: the menu file should not carry a promo.
                    price = int((m.group(3) or m.group(2)).replace(",", ""))
                    price_from = bool(m.group(1))
                elif text and not text.startswith("![") and not text.isdigit() and price is not None and not description:
                    description = text
                j += 1
            key = name.lower()
            if key not in seen:
                seen.add(key)
                current["items"].append(
                    {"name": name, "description": description, "price": price, "priceFrom": price_from}
                )
            i = j
            continue
        i += 1
    return [s for s in sections if s["items"]]


def menu_price_facts(markdown: str) -> dict[str, Any] | None:
    """Priced menu items and their range, or None when the page has no parseable menu."""
    menu = parse_menu(markdown)
    prices = [i["price"] for s in menu for i in s["items"] if i.get("price")]
    if not prices:
        return None
    return {"menuItemsPriced": len(prices), "priceRange": [min(prices), max(prices)]}
