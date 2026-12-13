<p align="center">
  <img src="assets/banner.png" alt="PICKED — Does AI pick your business?" width="640">
</p>

<p align="center">
  <a href="http://picked-alb-158748052.ap-southeast-2.elb.amazonaws.com"><img src="https://img.shields.io/badge/Live_Demo-AWS_ECS-10B981?style=for-the-badge" alt="Live Demo on AWS ECS"></a>
  <a href="https://github.com/abdullahiftikharcode/PICKED/releases/download/v1.0.0/picked.mp4"><img src="https://img.shields.io/badge/Demo_Video-2m12s_HD-111827?style=for-the-badge" alt="Watch 2m12s HD Demo"></a>
  <a href="#how-we-used-olostep"><img src="https://img.shields.io/badge/Powered_by-Olostep-0F766E?style=for-the-badge" alt="Powered by Olostep"></a>
  <a href="https://x.com/abdullahcodex/status/2132012109865316455?a=FzdysJcj-FpUCtPPgOQ&s=20"><img src="https://img.shields.io/badge/Demo-on_X-000000?style=for-the-badge" alt="Demo post on X"></a>
  <a href="https://lnkd.in/p/d22UTpd9"><img src="https://img.shields.io/badge/Demo-on_LinkedIn-0A66C2?style=for-the-badge" alt="Demo post on LinkedIn"></a>
</p>

# PICKED

**PICKED is the customer-discovery agent that proves why AI recommends your competitors instead of you—and gives business owners the fixes.**

It asks **ChatGPT**, **Perplexity**, and **Gemini** real local buyer questions through **Olostep**, reads every cited directory and website page with Olostep (`Map`, `Search`, `Answer`, `Scrape`, `Crawl`, and `Batch`), and walks your website in an observer-only browser to catch checkout friction. Tested on **SMASH** in Gulberg, Lahore, AI recommended SMASH in 7 of 18 answers vs. Zoro Burger's 12—because `smashlahore.pk` exposed just 212 crawlable characters and hid prices behind a modal while `mulk.pk` and `foodpanda.pk` drove the AI answers.

<p align="center">
  <a href="https://github.com/abdullahiftikharcode/PICKED/releases/download/v1.0.0/picked.mp4">
    <img src="assets/demo.gif" alt="PICKED walkthrough showing the Overview answer strip, Why you lost comparison, Customer journey friction, and Fix kit" width="840">
  </a>
  <br>
  <sub>Click the preview for the full 2m12s narrated walkthrough (<a href="https://github.com/abdullahiftikharcode/PICKED/releases/download/v1.0.0/picked.mp4"><code>picked.mp4</code></a> · <a href="https://x.com/abdullahcodex/status/2132012109865316455?a=FzdysJcj-FpUCtPPgOQ&s=20">X</a> · <a href="https://lnkd.in/p/d22UTpd9">LinkedIn</a>) or try the <a href="http://picked-alb-158748052.ap-southeast-2.elb.amazonaws.com">Live Deployment</a>.</sub>
</p>

**Why an owner should care today.** AI recommendations are built from pages owners already know: in the SMASH run, `foodpanda.pk` appeared in 10 of 18 answers and `mulk.pk` (quoting Google reviews) appeared in 11. Two of the three fixes in SMASH's action plan require no developer at all.

---

## Why PICKED

| Capability | What PICKED does |
|---|---|
| **Multi-engine AI discovery** | Asks **ChatGPT**, **Perplexity**, and **Gemini** local buyer questions via Olostep's AI parsers, storing answers, cited URLs, map cards, and pre-answer web searches (`app/apps/agent/src/olostep-discover.ts`), with a signed-in browser fallback (`--collector=browser`). |
| **Olostep web investigation** | Maps site URLs, searches local rankings, synthesizes rival advantages, and scrapes cited directories side by side with verified `sourceUrl` and `collectedAt` provenance (`services/investigate_competitor_gap.py`). |
| **Observer-only customer journey** | Navigates the live website with **Browser Use** (Gemini with automatic model fallback) under strict non-destructive rules—never submitting orders, payments, or forms (`services/simulate_customer_journey.py`). |
| **AI fix kit** | Generates ready-to-publish `schema.org` JSON-LD, `llms.txt`, and a static menu HTML page sourced from the business's own delivery listing, plus non-technical listing fixes and a WhatsApp developer handoff (`services/build_fix_kit.py`). |
| **Ask ChatGPT live & Run scan** | Onboards any business via a 2-step `/onboarding` wizard, triggers fresh scans directly from the dashboard header, and runs live ad-hoc ChatGPT queries (`app/apps/web/src/app/api/picked/ask/route.ts`). |
| **Weekly monitoring & Owner report** | Re-runs the full pipeline every 7 days inside the server, appends results over time, ships a mobile one-pager (`/api/picked/owner-report`), and dispatches **English or Roman Urdu** WhatsApp digests via **WAHA** (`services/send_whatsapp_alert.py`). |

---

## Install & Quickstart

Skip local setup and test the hosted app on AWS ECS: **[picked-alb-158748052.ap-southeast-2.elb.amazonaws.com](http://picked-alb-158748052.ap-southeast-2.elb.amazonaws.com)** (create an account at `/signup`, walk through `/onboarding`, and inspect the SMASH audit or trigger a fresh scan).

> [!NOTE]
> Self-hosting requires **Docker & Docker Compose**, an **`OLOSTEP_API_KEY`** from [olostep.com](https://www.olostep.com/), and a **`GEMINI_API_KEY`** (or `OPENAI_API_KEY`). See [`SETUP.md`](SETUP.md) for all environment options.

### Run locally with Docker (recommended)

```bash
cp .env.example .env
docker compose up -d --build
```

Verify the stack is serving at `http://localhost:3000`:

```bash
curl -I http://localhost:3000/dashboard
# HTTP/1.1 200 OK
```

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) to inspect the audit, or [http://localhost:3000/monitoring](http://localhost:3000/monitoring) to configure businesses, run audits, and pair WhatsApp via QR code.

<details>
<summary>Local Non-Docker Install &amp; 6-Stage Pipeline CLI Commands</summary>

Prerequisites: **Node.js 20+** (`corepack enable`), **Python 3.11+**, and keys filled in `.env`.

```bash
# 1. Python intelligence, Olostep, and Browser Use dependencies
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
# Optional local-browser fallback (--collector=browser):
# python -m camoufox fetch

# 2. JS/TS dashboard & discovery agent workspace
cd app
corepack pnpm install
corepack pnpm run build

# 3. Run the 5-stage pipeline end-to-end (or trigger from Setup & monitoring)
cd apps/agent
node --loader ts-node/esm src/picked-discover.ts --providers=chatgpt,gemini,perplexity
cd ../../..
python -u services/investigate_competitor_gap.py
python -u services/simulate_customer_journey.py
python -u services/build_fix_kit.py
python -u services/build_action_plan.py
python -I _tools/links.py

# 4. Launch the dashboard in local mode (reads root .env; no Postgres required)
cd app/apps/web
SKIP_ENV_VALIDATION=1 PICKED_APP_MODE=local corepack pnpm exec next dev --turbo --port 3000
```

</details>

---

## The Interface

| Landing & interactive tour | Overview |
|---|---|
| ![PICKED landing page with animated orbit hero and live audit showcase](assets/landing-hero.gif) | ![PICKED Overview: AI recommends SMASH in 7 of 18 answers, with one tile per AI answer](assets/overview.png) |
| **Why you lost** | **AI discovery** |
| ![You vs Zoro Burger on the sites AI reads, and Olostep evidence ledger](assets/why-you-lost.png) | ![Every AI answer with its sources, and Olostep live query bar](assets/ai-discovery.png) |
| **What to fix** | **Setup & monitoring** |
| ![Olostep menu & schema builder, priority fixes, and ready files](assets/what-to-fix.png) | ![Read-only SMASH demo setup, history chart, and WhatsApp alerts](assets/monitoring.png) |

---

## How We Used Olostep

Olostep powers two core layers in PICKED: first it **collects real AI assistant responses and citations**, then it **investigates the web evidence behind every ranking gap**.

```text
Stage 02  Ask the AI apps (app/apps/agent/src/olostep-discover.ts)
          POST /v1/scrapes   parser @olostep/chatgpt-results     ─┐  answer text, cited sources,
          POST /v1/batches   parser @olostep/gemini-results       ├─ map cards, and the web searches
          POST /v1/batches   parser @olostep/perplexity-results  ─┘  the AI ran before answering
                │
                ▼  every cited URL feeds Stage 03
Stage 03  Explain the answers (services/investigate_competitor_gap.py, olostep==1.2.3)
          client.maps.create      what pages the business site exposes
          client.searches.create  who ranks for the category in this area
          client.answers.create   sourced answer: why do these rivals get recommended?
          client.scrapes.create   read the pages the AI cites most, plus search finds
          client.scrapes.create   the business's listing vs the top rival's, side by side
                │
                ▼
Stage 05  Fix it (services/build_fix_kit.py)
          client.crawls.create    read the website the way an AI crawler does
          client.scrapes.create   check the website's own product pages for visible prices
                                  (menu + prices come from the listing Stage 03 already read)

Dashboard  Ask ChatGPT live (app/apps/web/src/app/api/picked/ask/route.ts)
          POST /v1/scrapes   parser @olostep/chatgpt-results   any question, answered in ~30 s

stages/03_olostep-investigation/output/
├── olostep-cache.json      # raw payloads + one row per Olostep request (id, credits)
├── evidence.json           # Evidence[]: sourceUrl, claim, collectedAt
└── gap-explanations.json   # "Why you lost" cards; every URL checked against Olostep data
```

<details>
<summary>Verified Olostep Request Log from the SMASH Demo Run (11 endpoints &amp; request IDs)</summary>

| Olostep call | Purpose in PICKED | Verified output & request IDs |
|---|---|---|
| `@olostep/chatgpt-results` (`POST /v1/scrapes`) | Ask ChatGPT buyer queries with citations. | 6/6 answered, 25–29 citations each. SMASH recommended #1 near MM Alam Rd and #5 in comparison; omitted in 4 broader queries (`scrape_0yhavnz0w1c4`, `scrape_w08h6wdc6z4a`, `scrape_av0v4c6m6x8j`, `scrape_pl20ovt87y24`, `scrape_l8eo9r5wafy7`, `scrape_u6dhcow93czg`). |
| `@olostep/gemini-results` (`POST /v1/batches`) | Collect Gemini buyer recommendations in batch. | 6/6 answered (`batch_30zvkaxx44vm`, `batch_adp9x06b5dfu`). |
| `@olostep/perplexity-results` (`POST /v1/batches`) | Collect Perplexity answers and sources. | Completed 1/6 (`batch_ue27lorpci0j`); 5 remaining items fell back to signed-in browser collection without credit loss. All 18 answers preserve collector provenance. |
| `client.maps.create(url=..., top_n=25)` | Discover crawlable URLs on the business domain. | 25 URLs mapped on `smashlahore.pk`, exposing 22 JS-backed product pages (`map_ldatz13hzk`). |
| `client.searches.create(query=..., limit=6)` | Check local SERP rankings by intent category. | 4 searches executed (`search_km0uklrvqj`, `search_08bdrhi3in`, `search_ykdktkher5`, `search_jqcrdqd9ym`). |
| `client.answers.create(task=...)` | Sourced synthesis of competitor advantages. | 2 answers citing 8 and 13 sources (`answer_nuhx390qlp`, `answer_9aj0f4tq7v`) linking pricing modals vs. competitor Foodpanda details. |
| `client.scrapes.create` (top cited domains) | Inspect guides and directories AI trusts most. | 8 pages read across `lahoreeatery.com` (12/18 answers), `mulk.pk` (11/18), `foodpanda.pk` (10/18), `pakscore.pk` (3/18). SMASH homepage returned 480 chars; Dukan page 97 chars. |
| `client.scrapes.create` (side-by-side listings) | Compare SMASH vs. Zoro Burger on top directories. | Foodpanda: SMASH 4.8 (3,000+ ratings, 47 items) vs. Zoro 4.9 (1,000+, 36 items). `mulk.pk` Google review quote: SMASH 4.4 (1,306) vs. Zoro 4.7 (6,495) (`scrape_vo2mvt91b5be`, `scrape_nvwt6ud4d67q`, `scrape_25wgrq9b7r9s`, `scrape_13cpfhhvyceb`). |
| `client.crawls.create(start_url=..., max_pages=40)` | Simulate an AI web crawler following links from `/`. | Crawled 1 page (homepage, 212 chars, 0 followable links) due to JS navigation (`crawl_c1ozs1wd7b`). |
| `client.scrapes.create` (product price audit) | Verify machine-readable pricing on product URLs. | 2 product pages returned 371 and 463 chars with no prices (`scrape_j8k02mb725u2`, `scrape_leh6d2fs5vzn`), triggering the static Fix Kit build. |
| `@olostep/chatgpt-results` (live dashboard) | Power "Ask ChatGPT live" on AI Discovery. | Answered in 26s (`scrape_00xbfx2h756x`). |

</details>

Every gap card checks its `sourceUrl` against URLs returned by Olostep (`evidence.json`), preserving `collectedAt` timestamps and phrasing interpretations as `"Likely reason"`. Country-targeted queries work via `countryCode` in `business.json` (or `--country=PK`), and failed batch items automatically resubmit with `--olostep-retries=N`.

### Honest Limits

- **Single verified business baseline:** Tested end-to-end on SMASH (Gulberg, Lahore); new businesses can be onboarded from `/onboarding` or `/monitoring` without code changes.
- **Perplexity parser fallback:** 5 of 6 Perplexity prompts fell back to a signed-in browser session in the SMASH run; every tile labels its collector honestly.
- **In-process weekly scheduler:** Weekly re-audits (~110 Olostep credits each) run while the PICKED server/container stays up.

---

## Repository Structure

| Path | What it contains |
|---|---|
| [`Dockerfile`](Dockerfile) & [`docker-compose.yml`](docker-compose.yml) | Unified container (Python Olostep/Browser Use/Camoufox + Next.js `@picked/*`) and WAHA (`:3001`). |
| [`SETUP.md`](SETUP.md) & [`.env.example`](.env.example) | `.env` template, Docker setup, WAHA QR pairing, and CLI runner reference. |
| [`CONTEXT.md`](CONTEXT.md) & [`_shared/data-model.md`](_shared/data-model.md) | 6-stage pipeline contracts and TypeScript/JSON schemas (`AIResult`, `Evidence`, `GapExplanation`, `JourneyResult`). |
| [`services/investigate_competitor_gap.py`](services/investigate_competitor_gap.py) | Olostep `maps`, `searches`, `answers`, and `scrapes` runner + side-by-side listing comparator. |
| [`services/simulate_customer_journey.py`](services/simulate_customer_journey.py) | Observer-only Browser Use checkout friction evaluator. |
| [`services/build_fix_kit.py`](services/build_fix_kit.py) & [`services/build_action_plan.py`](services/build_action_plan.py) | Static menu/JSON-LD/`llms.txt` Fix Kit builder and `demo-bundle.json` compiler. |
| [`services/send_whatsapp_alert.py`](services/send_whatsapp_alert.py) | Weekly English / Roman Urdu WhatsApp alert dispatcher via WAHA REST API. |
| [`app/apps/web/`](app/apps/web) | Next.js 15 app: landing (`/`), auth (`/signup`, `/login`), 2-step `/onboarding`, 6-view dashboard, and live scan controls. |
| [`stages/`](stages) | Audited JSON artifacts (`01`–`06`) and `check.md` gates verified by [`_tools/links.py`](_tools/links.py). |

---

## Built for Agents at Work (Olostep Hackathon)

Built by **Muhammad Abdullah** and **Faizan Amir** in Lahore during the 24-hour *Agents at Work* hackathon.

- **Try it live:** [http://picked-alb-158748052.ap-southeast-2.elb.amazonaws.com](http://picked-alb-158748052.ap-southeast-2.elb.amazonaws.com)
- **Watch & share:** [Demo video (`picked.mp4`)](https://github.com/abdullahiftikharcode/PICKED/releases/download/v1.0.0/picked.mp4) · [X Launch Thread](https://x.com/abdullahcodex/status/2132012109865316455?a=FzdysJcj-FpUCtPPgOQ&s=20) · [LinkedIn Demo Post](https://lnkd.in/p/d22UTpd9)
- **Found a bug or testing on another business?** [Open an issue](https://github.com/abdullahiftikharcode/PICKED/issues).

If PICKED helps you see what AI sees about a business, give the repository a star so more builders and owners can find it.

## License

All rights reserved.
