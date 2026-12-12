# PICKED — Pipeline Overview

Flow in one line: **Onboard local business -> Query AI engines -> Investigate why competitors win with Olostep -> Simulate customer website journey -> Ship prioritized fixes & 4-view dashboard -> Alert on WhatsApp.**

| Stage | Tier | Job | Primary Reuse / Layer |
|---|---|---|---|
| [`01_business-and-intents`](stages/01_business-and-intents/CONTEXT.md) | P0 | Onboard business and generate intents | PICKED workspace + local intent templates |
| [`02_ai-discovery`](stages/02_ai-discovery/CONTEXT.md) | P0 | Query AI engines and score gaps | **PICKED Browser Agent** + response scoring |
| [`03_olostep-investigation`](stages/03_olostep-investigation/CONTEXT.md) | P0 | Investigate competitor wins with Olostep | **Olostep** (Search/Scrape/Crawl/Answer) |
| [`04_customer-journey`](stages/04_customer-journey/CONTEXT.md) | P0 | Simulate customer website journey | **Browser Use** (observer-only) |
| [`05_action-plan-and-dashboard`](stages/05_action-plan-and-dashboard/CONTEXT.md) | P0 | Synthesize fixes and serve 4-view UI | **PICKED Web Dashboard** |
| [`06_monitoring-and-alerts`](stages/06_monitoring-and-alerts/CONTEXT.md) | P1 | Detect visibility shifts and alert via WhatsApp | **WAHA** (Docker + REST API) |

- **Factory (stable every run):** [`_shared/`](_shared/mission-and-rules.md)
- **Product (new every run):** each stage's `output/` JSON files
- **P0 demo path:** complete Stages `01` -> `02` -> `03` -> `04` -> `05` in order. Stage `06` is P1 once P0 passes.
- **Status rule:** a stage is complete only when its `output/` holds its named JSON artifacts and `output/check.md` starts with `pass` (`.gitkeep` does not count).
