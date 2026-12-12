# PICKED — OSS Reuse Map and Build Priorities

Rule: If an open-source repo solves 50–80% of a subsystem, fork, copy, or wrap it instead of writing a clean-room replacement. Delete unneeded SaaS features aggressively.

## Stage-to-repository map

| Stage | Primary Reuse | Secondary / Fallback | What we add (thin PICKED layer) |
|---|---|---|---|
| `01_business-and-intents` | **PICKED Workspace** (business entity) | Local query templates | `Business`, `Persona`, `IntentQuery` schema & local Lahore prompt generator |
| `02_ai-discovery` | **PICKED Browser Agent** (`chatgpt`, `perplexity`, `gemini` Playwright + Camoufox runners) | **Elmo** & **Vigie** (mention/position/SoV & citation-gap math) | Transparent visibility summary (`visibility-summary.json`) |
| `03_olostep-investigation` | **Olostep API** (`Search`, `Scrape`, `Crawl`/`Map`, `Answer`, `Batch`) | **Crawl4AI** (emergency local fallback only; never primary) | `investigate_competitor_gap(business, ai_results)` producing sourced `GapExplanation[]` |
| `04_customer-journey` | **Browser Use** (single worker call per persona -> strict JSON) | **Skyvern** (only if Browser Use fails) | `simulate_customer_journey(business, persona)` with observer-only prompt |
| `05_action-plan-and-dashboard` | **PICKED Web Dashboard** | **Elmo** (competitor/citation report patterns) | Focused views: **Overview**, **AI Discovery**, **Why You Lost**, **Customer Journey**, **Setup & Monitoring** + 3–5 prioritized `Action[]` |
| `06_monitoring-and-alerts` | **WAHA** (Docker + REST API + QR session) | **Evolution API** (only if WAHA setup fails) | Visibility-drop WhatsApp alert sender to one test number |

*Orchestration note:* Keep orchestration inside the primary TypeScript/Python workspace cleanly. Do not run two workflow frameworks.

## Priority tiers

- **P0 (Minimum Demo Path — Stages `01` through `05`):**
  PICKED workspace running -> ChatGPT + Perplexity + Gemini flows working -> 1 real Lahore business + intents -> competitor + citation extraction -> Olostep investigation with visible source URLs -> 1 Browser Use customer journey -> 3–5 prioritized actions -> PICKED dashboard.
- **P1 (Strong Demo Additions — Stage `06` + polish):**
  WAHA WhatsApp alert -> historical comparison -> source ranking -> journey screenshots.
- **P2 (Out of scope until P0 + P1 work):**
  Scheduled weekly runs, multiple businesses, automated report export, richer persona library, automated schema/listing fixes.
