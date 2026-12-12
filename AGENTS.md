# PICKED — Does AI pick your business?

Autonomous customer-discovery intelligence agent for local businesses (24-hour hackathon MVP targeting one real Lahore business).

## Where things live

| Folder | What it holds |
|---|---|
| `stages/` | 6-stage pipeline in execution order (`01`–`05` = P0, `06` = P1) |
| `_shared/` | factory rules, schemas, OSS reuse map, demo script ([mission](_shared/mission-and-rules.md), [data model](_shared/data-model.md), [OSS map](_shared/oss-reuse-map.md)) |
| `_templates/` | blank starters (`business-brief.json`, `check.md`) |
| `_tools/` | workspace utilities (`links.py` checks every link and contract input) |
| `setup/` | one-time target business & env checklist ([questionnaire](setup/questionnaire.md)) |

## Route by what just happened

| If | Go to | Then stop at |
|---|---|---|
| setting up the demo business or keys | [questionnaire](setup/questionnaire.md) | answers filled and `.env` ready |
| starting or inspecting the pipeline | [pipeline overview](CONTEXT.md) | the current stage's check |
| onboarding business + generating intents | [01_business-and-intents](stages/01_business-and-intents/CONTEXT.md) | `output/check.md` = `pass` |
| running ChatGPT / Perplexity / Gemini | [02_ai-discovery](stages/02_ai-discovery/CONTEXT.md) | `output/check.md` = `pass` |
| investigating competitor gaps with Olostep | [03_olostep-investigation](stages/03_olostep-investigation/CONTEXT.md) | `output/check.md` = `pass` |
| running Browser Use website journey | [04_customer-journey](stages/04_customer-journey/CONTEXT.md) | `output/check.md` = `pass` |
| generating actions + 4-view dashboard | [05_action-plan-and-dashboard](stages/05_action-plan-and-dashboard/CONTEXT.md) | `output/check.md` = `pass` |
| sending WhatsApp alert via WAHA (P1) | [06_monitoring-and-alerts](stages/06_monitoring-and-alerts/CONTEXT.md) | `output/check.md` = `pass` |
| asked for status | scan `stages/*/output/` and any `check.md` | report what exists |

## Invariants

- Load only the current stage's `CONTEXT.md`, its listed `## Inputs`, and its named `_shared/` refs.
- Nothing moves to the next stage until the previous stage's `output/check.md` starts with `pass`.
- Olostep is mandatory in Stage 03; reuse PICKED's `app/` workspace runners/UI, Browser Use, and WAHA per `_shared/oss-reuse-map.md`.
