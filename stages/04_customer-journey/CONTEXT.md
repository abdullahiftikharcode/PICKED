# 04_customer-journey - Simulate customer website journey

One job: run an observer-only Browser Use simulation for a target persona on the business website and record conversion friction in strict JSON.

## Inputs
- Working (this run): `../01_business-and-intents/output/business.json`
- Working (this run): `../01_business-and-intents/output/personas.json`
- Reference (every run): `../../_shared/data-model.md`
- Reference (every run): `../../_shared/oss-reuse-map.md`

Do NOT load: Stage 02 AI raw answers or Stage 03 Olostep caches.

## Process
1. If `business.json` or `personas.json` is missing/empty, stop.
2. Run `simulate_customer_journey(business, persona)` using a single **Browser Use** worker call per demo persona (use Skyvern only if Browser Use fails).
3. Enforce observer-only rules from `data-model.md`: locate menu/services, prices, location, opening hours, and order/booking CTA, then stop. Never place orders, submit payments, send messages, or create accounts.
4. Save strict JSON `JourneyResult[]` to `journey-results.json` (and optional screenshots to `output/screenshots/`).

## Outputs
- `journey-results.json` -> `output/`
- `check.md` -> `output/`

## Check
Schema + safety check confirms `journey-results.json` validates against `JourneyResult`, zero destructive actions were taken, and >=1 concrete friction point or verified conversion path is recorded. Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
