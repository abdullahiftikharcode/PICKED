# 06_monitoring-and-alerts - Detect visibility shifts and alert via WhatsApp (P1)

One job: compare visibility runs for meaningful changes and send a concise WhatsApp summary alert through WAHA.

## Inputs
- Working (this run): `../02_ai-discovery/output/visibility-summary.json`
- Working (this run): `../05_action-plan-and-dashboard/output/action-plan.json`
- Working (config): `../../setup/questionnaire.md`
- Reference (every run): `../../_shared/mission-and-rules.md`
- Reference (every run): `../../_shared/oss-reuse-map.md`

Do NOT load: raw caches, Browser Use traces, or Olostep full scrapes.

## Process
1. Confirm P0 Stage 05 `check.md` is `pass` and WAHA Docker container has an active QR-linked session.
2. Compare current `visibility-summary.json` against baseline/previous run (or trigger manual demo alert from Stage 05 top 3 actions).
3. Format `alert-payload.json` (pick rate, top competitor beating target, top fix) and POST to WAHA REST API (`Evolution API` only if WAHA fails).
4. Record `alert-receipt.json` with timestamp and WAHA message ID; never commit WhatsApp auth state.

## Outputs
- `alert-payload.json` -> `output/`
- `alert-receipt.json` -> `output/`
- `check.md` -> `output/`

## Check
Verify WAHA returns HTTP 200/201 and the single test recipient WhatsApp number receives the formatted alert. Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
