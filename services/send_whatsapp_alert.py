"""Stage 06 (P1): WhatsApp visibility & action alert via WAHA.

Reads Stage 02 visibility-summary.json & Stage 05 action-plan.json/demo-bundle.json,
formats a concise business-owner WhatsApp alert, posts to WAHA REST API, and
writes alert-payload.json, alert-receipt.json, and check.md.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPO_ROOT / ".env", override=False)

STAGE_02_OUT = REPO_ROOT / "stages" / "02_ai-discovery" / "output"
STAGE_05_OUT = REPO_ROOT / "stages" / "05_action-plan-and-dashboard" / "output"
STAGE_06_OUT = REPO_ROOT / "stages" / "06_monitoring-and-alerts" / "output"


def normalize_chat_id(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if not digits:
        raise ValueError("Recipient phone number must contain digits (e.g. 923001234567)")
    return f"{digits}@c.us"


def build_alert_text(bundle: dict[str, Any]) -> str:
    biz = bundle["business"]
    ov = bundle["overview"]
    top_comp = ov.get("topCompetitor")
    actions = bundle.get("actions", [])
    top_action = actions[0] if actions else None
    journey = (bundle.get("customerJourneys") or [None])[0]

    lines = [
        f"*PICKED AI Visibility Alert — {biz['name']}* ({biz.get('neighborhood') or biz['city']})",
        "",
        f"• *AI Pick Rate:* {ov['aiVisibilityPct']}% ({ov['recommendedCount']}/{ov['totalQueries']} customer searches)",
    ]
    if ov.get("averagePosition"):
        lines.append(f"• *Avg Position:* #{ov['averagePosition']}")
    if top_comp:
        lines.append(
            f"• *Top Competitor:* {top_comp['name']} (appeared {top_comp['appearances']}/{ov['totalQueries']}×, beat {biz['name']} {top_comp['beatTargetCount']}×)"
        )
    if journey and journey.get("frictionPoints"):
        lines.append(f"• *Website Friction:* {journey['frictionPoints'][0]}")
    if top_action:
        lines.append(f"• *#1 Priority Fix:* {top_action['title']}")

    lines.append("")
    lines.append("_Open PICKED -> Why You Lost to inspect verified web sources._")
    return "\n".join(lines)


def send_waha_alert(recipient_phone: str, session: str = "default") -> dict[str, Any]:
    waha_url = os.environ.get("WAHA_URL", "http://localhost:3001").rstrip("/")
    waha_key = os.environ.get("WAHA_API_KEY", "").strip()

    bundle = json.loads((STAGE_05_OUT / "demo-bundle.json").read_text(encoding="utf-8"))
    chat_id = normalize_chat_id(recipient_phone)
    text = build_alert_text(bundle)

    payload = {
        "session": session,
        "chatId": chat_id,
        "text": text,
    }
    (STAGE_06_OUT / "alert-payload.json").write_text(
        json.dumps(
            {**payload, "businessId": bundle["business"]["id"], "generatedAt": datetime.now(timezone.utc).isoformat()},
            indent=2,
        ),
        encoding="utf-8",
    )

    headers = {"Content-Type": "application/json"}
    if waha_key:
        headers["X-Api-Key"] = waha_key

    req = urllib.request.Request(
        f"{waha_url}/api/sendText",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            receipt = {
                "status": resp.status,
                "recipient": chat_id,
                "session": session,
                "response": json.loads(raw) if raw else {},
                "sentAt": datetime.now(timezone.utc).isoformat(),
            }
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"WAHA HTTP {exc.code}: {err_body}") from exc

    (STAGE_06_OUT / "alert-receipt.json").write_text(
        json.dumps(receipt, indent=2), encoding="utf-8"
    )
    (STAGE_06_OUT / "check.md").write_text(
        "\n".join(
            [
                "pass",
                f"Stage 06 WAHA alert sent to {chat_id} (HTTP {receipt['status']}) at {receipt['sentAt']}",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    return receipt


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python services/send_whatsapp_alert.py <phone_digits>", file=sys.stderr)
        raise SystemExit(1)
    res = send_waha_alert(sys.argv[1])
    print("Stage 06 complete ->", json.dumps(res))
