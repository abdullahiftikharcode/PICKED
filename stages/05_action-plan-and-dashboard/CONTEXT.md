# 05_action-plan-and-dashboard - Synthesize fixes and serve 4-view UI

One job: combine AI discovery, Olostep evidence, and customer journey friction into 3–5 prioritized actions and power the 4-view PICKED dashboard.

## Inputs
- Working (this run): `../01_business-and-intents/output/business.json`
- Working (this run): `../02_ai-discovery/output/visibility-summary.json`
- Working (this run): `../03_olostep-investigation/output/gap-explanations.json`
- Working (this run): `../04_customer-journey/output/journey-results.json`
- Reference (every run): `../../_shared/data-model.md`
- Reference (every run): `../../_shared/mission-and-rules.md`

Do NOT load: raw `olostep-cache.json` or raw `ai-results.json` unless drilling down on a specific citation.

## Process
1. If Stage 02, 03, or 04 `check.md` is not `pass`, stop and resolve the failing stage first.
2. Build the AI fix kit (`services/build_fix_kit.py` -> `fix-kit.json`): menu and prices from the business's own listing that Olostep read in Stage 03, matched to the website's product pages, plus JSON-LD, `llms.txt` and a plain menu page. Skipped (no file) when no listing with prices was found.
3. Synthesize 3–5 `Action` items (`critical` / `high` / `medium`) in `action-plan.json`, each grounded in `Evidence[]` URLs or observed `frictionPoints[]` (no automatic website/listing edits).
4. Assemble `demo-bundle.json` so the PICKED UI renders fast and consistently across **Overview**, **AI discovery**, **Why you lost**, **AI fix kit**, **Customer journey**, and **Setup & monitoring**.

## Outputs
- `fix-kit.json` -> `output/`
- `action-plan.json` -> `output/`
- `demo-bundle.json` -> `output/`
- `check.md` -> `output/`

## Check
Run the 2–3 minute demo script in `mission-and-rules.md` end-to-end on the dashboard: confirm numbers match across all 4 views, Olostep source URLs open/resolve, journey friction is clear, and 3–5 prioritized actions appear. Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
