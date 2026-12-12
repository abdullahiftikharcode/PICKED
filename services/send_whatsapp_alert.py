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


ENGINE_LABELS = {"chatgpt": "ChatGPT", "perplexity": "Perplexity", "gemini": "Gemini"}


def build_alert_text(bundle: dict[str, Any], language: str = "en") -> str:
    """WhatsApp alert text. Keep in step with buildAlertPreview in app/apps/web/src/app/api/picked/waha/route.ts.

    language "ur" is Roman Urdu, the way most Lahore owners text.
    """
    biz = bundle["business"]
    ov = bundle["overview"]
    top_comp = ov.get("topCompetitor")
    actions = bundle.get("actions", [])
    top_action = actions[0] if actions else None
    # Sites AI used in the most answers (a link count would favour one long answer).
    cited = sorted(
        bundle.get("olostep", {}).get("aiCitedDomains") or [],
        key=lambda d: (d.get("answers") or 0, d.get("citations") or 0),
        reverse=True,
    )
    cited_sites = [d["domain"] for d in cited[:3]]
    engine_names = [ENGINE_LABELS.get(e, e) for e in ov.get("enginesTested") or []]
    joiner = " aur " if language == "ur" else " and "
    engines = (", ".join(engine_names[:-1]) + joiner + engine_names[-1]) if len(engine_names) > 1 else "".join(engine_names)
    questions = ov.get("questionsCount") or len(bundle.get("queries", []))
    place = biz.get("neighborhood") or biz["city"]

    rival_picks = (top_comp or {}).get("recommendedCount") or (top_comp or {}).get("beatTargetCount")
    picked = f"{ov['recommendedCount']} of {ov['totalQueries']}"

    if language == "ur":
        lines = [
            f"*PICKED AI report: {biz['name']}* ({place})",
            "",
            f"Humne {engines or 'AI apps'} se wohi {questions} sawal pooche jo aap ke customers poochte hain.",
            "",
            f"• AI ne {ov['totalQueries']} jawabon mein se {ov['recommendedCount']} mein {biz['name']} ko chuna.",
        ]
        if top_comp and rival_picks:
            lines.append(f"• {top_comp['name']} ko {rival_picks} mein chuna.")
        if cited_sites:
            lines.append(f"• AI ne sab se zyada yeh sites parhi: {', '.join(cited_sites)}")
        if top_action:
            lines.append(f"• Sab se pehle yeh karein: {top_action['title']}")
        lines += ["", "PICKED kholein aur \"What to fix\" mein tayyar files dekhein."]
        return "\n".join(lines)

    lines = [
        f"*PICKED AI report: {biz['name']}* ({place})",
        "",
        f"We asked {engines or 'AI apps'} the {questions} questions your customers ask.",
        "",
        f"• AI picked {biz['name']} in {picked} answers.",
    ]
    if top_comp and rival_picks:
        lines.append(f"• {top_comp['name']} was picked in {rival_picks}.")
    if cited_sites:
        lines.append(f"• AI read these sites most: {', '.join(cited_sites)}")
    if top_action:
        lines.append(f"• Fix this first: {top_action['title']}")
    lines += ["", "Open PICKED and go to \"What to fix\" for the ready files."]
    return "\n".join(lines)


def send_waha_alert(recipient_phone: str, session: str = "default", language: str = "en") -> dict[str, Any]:
    waha_url = os.environ.get("WAHA_URL", "http://localhost:3001").rstrip("/")
    waha_key = os.environ.get("WAHA_API_KEY", "").strip()

    bundle = json.loads((STAGE_05_OUT / "demo-bundle.json").read_text(encoding="utf-8"))
    chat_id = normalize_chat_id(recipient_phone)
    text = build_alert_text(bundle, language)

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
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    lang = "ur" if "--lang=ur" in sys.argv else "en"
    if not args:
        print("Usage: python services/send_whatsapp_alert.py <phone_digits> [--lang=ur]", file=sys.stderr)
        raise SystemExit(1)
    res = send_waha_alert(args[0], language=lang)
    print("Stage 06 complete ->", json.dumps(res))
