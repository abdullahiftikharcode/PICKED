<p align="center">
  <img src="assets/banner.png" alt="PICKED — Does AI pick your business?" width="640">
</p>

# PICKED

**PICKED is an agent that checks whether AI assistants recommend a local business, uses Olostep to find out why rivals get picked instead, and gives the owner the fixes: ready files for the website, the listings to update, and a weekly report on WhatsApp.**

PICKED asks **ChatGPT**, **Perplexity** and **Gemini** the questions real customers ask, through **Olostep's AI-engine parsers**. It then reads the pages those answers cite with **Olostep** (`Map`, `Search`, `Answer`, `Scrape`, `Crawl` and `Batch`), and walks the business's website like a shopper, in a browser that never places an order. From that evidence it writes the plan. The demo business is SMASH, a smash-burger restaurant in Gulberg, Lahore. AI recommends SMASH in 7 of 18 answers, and its rival Zoro Burger in 12.

![PICKED Overview: AI recommends SMASH in 7 of 18 answers, with one tile per AI answer](assets/overview.png)

**Why an owner should care today.** AI answers about where to eat are built from sites owners already know. In the SMASH run, foodpanda.pk was a source in 10 of the 18 answers, and mulk.pk, which quotes Google reviews, was a source in 11. AI reads these pages, so improving them is a direct way to change what it reads about the business. Two of the three fixes in the SMASH plan need no developer.

## Why PICKED

| Capability | What PICKED does |
|---|---|
| **Multi-engine AI discovery** | Asks **ChatGPT**, **Perplexity**, and **Gemini** real local buyer questions through Olostep's AI-engine parsers and keeps each answer, its cited sources, its map cards, and the web searches the AI ran first (`app/apps/agent/src/olostep-discover.ts`). When Olostep cannot collect an answer, the browser collector (`--collector=browser`) asks the same question in a signed-in browser session; each answer records which collector produced it. |
| **Olostep evidence investigation** | Maps site structure, searches local directories and guides, synthesizes competitor advantages, and scrapes source pages with traceable URLs and timestamps (`services/investigate_competitor_gap.py`). |
| **Observer-only customer journey** | Navigates the live business website via **Browser Use** (Gemini, with automatic model fallback) under strict non-destructive rules—no fake checkouts, forms, or bookings (`services/simulate_customer_journey.py`). |
| **You vs your rival, on the sites AI reads** | On the sites AI cites most, Olostep reads the business's own listing and the top rival's listing, then compares ratings, review counts and visible prices (`compare_platforms` in `services/investigate_competitor_gap.py`). |
| **AI fix kit** | Builds three files the owner can publish today: schema.org JSON-LD, `llms.txt`, and a menu page that needs no JavaScript. The menu and prices come from the business's own delivery listing, read by Olostep. Olostep crawls the website the way an AI crawler does and checks its product pages for prices. Fixes an owner can make alone (claim a listing, add menu photos, ask for reviews) are marked "No developer needed" with a direct link, and a ready WhatsApp message to send the files to whoever runs the site (`services/build_fix_kit.py`). |
| **Ask ChatGPT live** | Type any customer question on the AI discovery screen. PICKED asks ChatGPT through Olostep and shows whether the business was recommended, who was recommended instead, and the sources ChatGPT used (`app/apps/web/src/app/api/picked/ask/route.ts`). |
| **Actionable 6-view dashboard** | Surfaces `Overview`, `AI discovery`, `Why you lost`, `What to fix` (the action plan and the AI fix kit), `Customer journey`, and `Setup & monitoring` at `http://localhost:3000`. |
| **Weekly check + WhatsApp report** | Switch on "Check every week" on Setup & monitoring: while PICKED runs (dashboard or Docker), it re-asks the AI apps every 7 days with fresh Olostep data, rebuilds the plan, adds the result to the history chart and sends the owner the report on WhatsApp in **English or Roman Urdu** via **WAHA** (`app/apps/web/src/lib/picked/schedule.ts`, `services/send_whatsapp_alert.py`). |
| **Owner report, no setup** | The owner never installs anything. Whoever runs PICKED downloads a one-page report from What to fix (verdict, every answer, the fixes, direct listing links) and sends it on WhatsApp; it opens on any phone (`/api/picked/owner-report`). |

---

## The dashboard

| Why you lost | What to fix |
|---|---|
| ![You vs Zoro Burger on the sites AI reads, and every question SMASH lost](assets/why-you-lost.png) | ![The three fixes in order, the ones that need no developer, and the three ready files](assets/what-to-fix.png) |
| **AI discovery** | **Setup & monitoring** |
| ![Every AI answer with its sources, and Ask ChatGPT live](assets/ai-discovery.png) | ![The weekly check, results over time and the WhatsApp report in English or Roman Urdu](assets/monitoring.png) |

## What we built in these 24 hours

PICKED started from a fork of an MIT-licensed open-source AI visibility tracker by Aryaman Todkar ([`app/LICENSE`](app/LICENSE)). From it we kept the Next.js app shell, the shared UI kit, the response-analysis package, and the browser-based provider runner (still available with `--collector=browser`).

Built during the hackathon (12 Dec 10:00 to 13 Dec 10:00 PKT; the git history starts at 14:58 on 12 Dec):

- **Olostep collector for AI answers**: ChatGPT, Gemini and Perplexity through Olostep's AI-engine parsers, with country selection and free resubmits of failed items (`app/apps/agent/src/olostep-discover.ts`).
- **The five-stage pipeline** in `services/` and `stages/`: business brief and questions, Olostep investigation (`Map`, `Search`, `Answer`, `Scrape`), the Browser Use customer walkthrough, and the action plan.
- **You vs your rival** on the sites AI cites most, read side by side with Olostep.
- **The AI fix kit**: Olostep `Crawl` + `Scrape` evidence, the menu parsed from the business's own listing, JSON-LD, `llms.txt`, a plain menu page, "No developer needed" fixes with a direct link to the listing, and the WhatsApp developer handoff.
- **Ask ChatGPT live** from the dashboard, through Olostep.
- **WhatsApp alerts** through WAHA, in English and Roman Urdu.
- **Weekly check**: a scheduler inside the dashboard server reruns the whole pipeline every 7 days with fresh Olostep data, keeps a results-over-time history and sends the WhatsApp report (`app/apps/web/src/lib/picked/schedule.ts`, `app/apps/web/src/lib/picked/pipeline.ts`).
- **The owner's report**: one HTML page the owner opens on any phone, with the verdict, every answer and the three fixes (`app/apps/web/src/app/api/picked/owner-report/route.ts`).
- **Gemini model fallback** so a retired or rate-limited model never stops a run.
- **The six-page dashboard**: Overview with the answer strip, AI discovery, Why you lost, What to fix, Customer journey, Setup & monitoring. Every page reads the same counts, so a number never changes between pages.

---

## How We Used Olostep

Olostep does two jobs in PICKED. First, it **asks the AI apps the customer's questions**. Then it **reads the web to explain the answers**. Without Olostep, the pipeline has no data to work on.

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

### What each call did in the SMASH demo run (12 Dec 2026)

| Olostep call | Why PICKED uses it | Result in this run (request ids) |
|---|---|---|
| Parser `@olostep/chatgpt-results` via `POST /v1/scrapes` | Ask ChatGPT each customer question the way a customer would, and keep its sources. | 6 of 6 questions answered, 25–29 cited sources each. ChatGPT recommended SMASH for only two of them: "best smash burger near MM Alam Road" (question 2, ranked #1) and the comparison question that names SMASH (question 4, ranked #5). It left SMASH out of "best burgers in Gulberg", budget, family, and late-night delivery. (`scrape_0yhavnz0w1c4`, `scrape_w08h6wdc6z4a`, `scrape_av0v4c6m6x8j`, `scrape_pl20ovt87y24`, `scrape_l8eo9r5wafy7`, `scrape_u6dhcow93czg`) |
| Parser `@olostep/gemini-results` via `POST /v1/batches` | Same questions on Gemini. Our account's synchronous Gemini parser needs approval, so PICKED falls back to a batch automatically. | 6 of 6 answered (`batch_30zvkaxx44vm`, `batch_adp9x06b5dfu`). |
| Parser `@olostep/perplexity-results` via `POST /v1/batches` | Same questions on Perplexity. | The parser completed 1 of 6 in this run (`batch_ue27lorpci0j`); the retries also failed. Olostep did not charge for the failed items. PICKED asked those 5 questions in a signed-in Perplexity browser session instead, so the run has all 18 answers: 13 through Olostep, 5 through the browser, each labelled on the AI discovery page. |
| `client.maps.create(url=..., top_n=25)` | See which pages the business site exposes. | 25 URLs on `smashlahore.pk`, including product pages (`map_ldatz13hzk`). |
| `client.searches.create(query=..., limit=6)` | Find who ranks for the category in the area, using words built from the business profile. | 4 searches (`search_km0uklrvqj`, `search_08bdrhi3in`, `search_ykdktkher5`, `search_jqcrdqd9ym`). |
| `client.answers.create(task=...)` | Get a sourced explanation of why the rivals get recommended. | 2 answers with 8 and 13 sources (`answer_nuhx390qlp`, `answer_9aj0f4tq7v`). One found that SMASH's site hides prices behind a location picker, while Zoro's Foodpanda listing gives full item descriptions. |
| `client.scrapes.create(url_to_scrape=..., formats=["markdown"])` | Read the pages the AI cites most, one page per domain. | 8 pages. Of the 18 AI answers, foodpanda.pk was a source in 10 (49 links), lahoreeatery.com in 12 (28), mulk.pk in 11 (25) and pakscore.pk in 3 (12). SMASH is named on all four, but lahoreeatery.com's guide opens with MEG at #1, and mulk.pk names MEG, Zoro Burger and Burger O'Clock before SMASH. A scrape of the SMASH homepage returns 480 characters of text (the crawl below got 212); the cited pages give an AI about 9.6k each. SMASH's Dukan ordering page returned an almost empty page (97 characters). |
| `client.scrapes.create`, side by side | On the two sites AI cites most, read SMASH's listing and Zoro Burger's listing. | Foodpanda (a source in 10 of 18 answers): SMASH 4.8 from 3000+ ratings and 47 menu items with prices, Zoro 4.9 from 1000+ and 36, so SMASH leads there. mulk.pk (a source in 11 of 18) quotes Google reviews: SMASH 4.4 from 1,306, Zoro 4.7 from 6,495. That is the real review gap, and it went into the action plan. (`scrape_vo2mvt91b5be`, `scrape_nvwt6ud4d67q`, `scrape_25wgrq9b7r9s`, `scrape_13cpfhhvyceb`) |
| `client.crawls.create(start_url=..., max_pages=40)` | Read the website the way an AI crawler does: start at the homepage and follow links. | Olostep could read 1 page: the homepage, with 212 characters of text and no links to follow. The site builds its links with JavaScript, so a crawler cannot reach the 22 product pages that `/maps` found through the sitemap (`crawl_c1ozs1wd7b`). |
| `client.scrapes.create`, fix kit check | Can a machine see a price on the website's own product pages? | Two product pages gave 371 and 463 characters of text and no price (`scrape_j8k02mb725u2`, `scrape_leh6d2fs5vzn`). The Foodpanda listing has all 47 items with prices, so the fix kit publishes that menu as JSON-LD, `llms.txt` and a plain menu page. |
| Parser `@olostep/chatgpt-results`, live | "Ask ChatGPT live" on the dashboard. | "What are the best smash burgers in Gulberg Lahore?" answered in 26 s: SMASH recommended #2 after Zoro Burger (`scrape_00xbfx2h756x`). |

PICKED can ask from the business's own country (`countryCode` in `business.json`, or `--country=PK`), because a customer in Lahore can see different answers than one in the US. The SMASH run used Olostep's default country, the US. When a parser fails an item, Olostep doesn't charge for it, so PICKED resubmits failed items in a fresh batch (`--olostep-retries=N`, default 1).

Every gap card on the dashboard's **Why you lost** screen links to a `sourceUrl` that PICKED checks against the URLs Olostep actually returned, with the `collectedAt` time. Interpretations are worded as "Likely reason" because a source suggests a cause but doesn't prove it. Open any answer on the **AI discovery** screen to see how it was collected (Olostep or the signed-in browser) and the web searches ChatGPT ran before answering.

### Limits

- **Tested on one business so far** (SMASH, Gulberg, Lahore). The business, rivals, city and questions are set on Setup & monitoring, so another business needs new settings, not new code.
- **The weekly check runs inside the PICKED server.** It runs only while PICKED is running, in Docker or as the dashboard. Each check uses about 110 Olostep credits.
- **Perplexity:** Olostep's parser failed 5 of the 6 questions in this run, without charging for them. Those answers came from a signed-in browser, and the dashboard labels each one.
- **AI answers vary** between runs and by country. The SMASH run asked from the US, Olostep's default. Set `countryCode` to `PK` in `business.json` to ask the way a customer in Lahore would.
- **Running PICKED needs Docker and API keys** (Olostep, plus Gemini or OpenAI). The owner needs neither: they get the report page and the WhatsApp message.

---

## Install & Quickstart

Configure `.env` once from [`.env.example`](.env.example), then build and launch the full stack in one command (**PICKED dashboard + Olostep/Browser Use + Camoufox + WAHA WhatsApp**):

```bash
cp .env.example .env
docker compose up -d --build
```

Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) to explore the visibility audit, or [http://localhost:3000/monitoring](http://localhost:3000/monitoring) to configure businesses, run fresh audits, and pair WhatsApp via QR code. See [`SETUP.md`](SETUP.md) for the complete `.env` reference and Docker commands.


<details>
<summary>Local Non-Docker Install & Pipeline CLI Commands</summary>

Prerequisites: **Node.js 20+** (`corepack enable`), **Python 3.11+**, and API keys (`OLOSTEP_API_KEY`, `GEMINI_API_KEY` / `OPENAI_API_KEY`) in root `.env`.

```bash
# 1. Python intelligence, Olostep, and Browser Use dependencies (in a virtualenv)
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
# Only for the optional local-browser collector (--collector=browser):
# python -m camoufox fetch

# 2. JS/TS dashboard & browser-runner workspace
cd app
corepack pnpm install
corepack pnpm run build

# 3. Run the 5-stage pipeline (optional; the Setup & monitoring page also starts runs)
cd apps/agent
node --loader ts-node/esm src/picked-discover.ts --providers=chatgpt,gemini,perplexity
cd ../../..
python -u services/investigate_competitor_gap.py
python -u services/simulate_customer_journey.py
python -u services/build_fix_kit.py
python -u services/build_action_plan.py
python -I _tools/links.py

# 4. Launch the dashboard in local mode (no database needed; it reads the keys from the root .env).
#    Keep the .venv active so dashboard runs find Python.
cd app/apps/web
SKIP_ENV_VALIDATION=1 PICKED_APP_MODE=local corepack pnpm exec next dev --turbo --port 3000
```

</details>

---

## Repository Structure

| Path | What it contains |
|---|---|
| [`Dockerfile`](Dockerfile) | Unified container building Python (Olostep, Browser Use, Camoufox) + Node `@picked/*` web & agent apps. |
| [`docker-compose.yml`](docker-compose.yml) | One-command orchestration for PICKED (`:3000`) and WAHA WhatsApp (`:3001`). |
| [`SETUP.md`](SETUP.md) | Step-by-step `.env` setup, Docker commands, WAHA pairing, and CLI instructions. |
| [`.env.example`](.env.example) | Safe environment variable template for Olostep, Gemini/OpenAI, and WAHA. |
| [`CONTEXT.md`](CONTEXT.md) | 6-stage pipeline overview, dependencies, and state contracts. |
| [`_shared/data-model.md`](_shared/data-model.md) | JSON schemas for `AIResult`, `Evidence`, `GapExplanation`, `JourneyResult`, and `ActionItem`. |
| [`services/investigate_competitor_gap.py`](services/investigate_competitor_gap.py) | Olostep `maps`, `searches`, `answers`, and `scrapes` runner + gap synthesis. |
| [`services/simulate_customer_journey.py`](services/simulate_customer_journey.py) | Observer-only Browser Use website friction evaluator. |
| [`services/menu_parse.py`](services/menu_parse.py) | One menu and price parser shared by the side-by-side comparison and the fix kit, so both count the same items. |
| [`services/build_fix_kit.py`](services/build_fix_kit.py) | AI fix kit: menu and prices from the business's listing, product-page price check, JSON-LD, `llms.txt`, menu page. |
| [`services/build_action_plan.py`](services/build_action_plan.py) | Action plan generator compiling unified `demo-bundle.json`. |
| [`services/send_whatsapp_alert.py`](services/send_whatsapp_alert.py) | Optional WhatsApp alert dispatcher via WAHA REST API. |
| [`stages/`](stages) | Cached JSON artifacts (`01` through `06`) and `check.md` gate files verified by [`_tools/links.py`](_tools/links.py). |
| [`setup/questionnaire.md`](setup/questionnaire.md) | Target business brief (`SMASH`, Gulberg, Lahore) and environment checklist. |

## License

All rights reserved.

