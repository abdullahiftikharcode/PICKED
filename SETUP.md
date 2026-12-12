# PICKED — Setup Guide (`.env` & One-Command Docker)

Follow these steps to configure credentials and launch the complete PICKED stack (**Next.js dashboard**, **AI discovery browser runners**, **Olostep web investigator**, **Browser Use walkthrough**, and **WAHA WhatsApp alerts**) in one command.

---

## 1. Prerequisites

- **Docker & Docker Compose** (Desktop or Engine v24+)
- **Olostep API Key** (`OLOSTEP_API_KEY`) — required for competitor web research ([olostep.com](https://www.olostep.com/))
- **LLM API Key** (`GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/), or an OpenAI API key)

---

## 2. Create `.env`

Copy the safe template and add your keys:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and fill in:

```dotenv
# Required: Olostep web investigation (Stage 03)
OLOSTEP_API_KEY=olostep_...

# Required: Gemini (or OpenAI) for response analysis, Browser Use & action synthesis
GEMINI_API_KEY=AIza...
GOOGLE_API_KEY=AIza...
OPENAI_API_KEY=AIza...
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
ANALYSIS_LLM_PROVIDER=openai
ANALYSIS_OPENAI_MODEL=gemini-3.5-flash-lite
ANALYSIS_OPENAI_API=chat

# WhatsApp API key shared between PICKED and the WAHA container
WAHA_API_KEY=picked-waha
```

> [!NOTE]
> Inside Docker Compose, `WAHA_URL` is wired automatically to `http://waha:3000` so the `picked` container reaches the `waha` container without extra network config. Leave `WAHA_URL=http://localhost:3001` in `.env` for local non-Docker runs.

---

## 3. Start Everything in One Command

```bash
docker compose up -d --build
```

What this starts:

| Service | URL | Role |
|---|---|---|
| `picked` | [http://localhost:3000](http://localhost:3000) | 5-view dashboard + Python Olostep & Browser Use pipeline + Camoufox runners |
| `waha` | [http://localhost:3001](http://localhost:3001) | WhatsApp HTTP API (`NOWEB` engine) for QR pairing & live owner alerts |

Stop everything cleanly at any time:

```bash
docker compose down
```

---

## 4. Pair WhatsApp & Run Audits in the UI

1. Open [http://localhost:3000/dashboard](http://localhost:3000/dashboard) to inspect the pre-populated audit or view your configured business.
2. Open [http://localhost:3000/monitoring](http://localhost:3000/monitoring) (**Setup & Monitoring**):
   - Edit the **Target Business**, competitors, persona, and customer queries, or click **Auto-generate** to synthesize new local questions.
   - Click **Run fresh audit** to run AI discovery, Olostep investigation, Browser Use walkthrough, and action-plan synthesis.
   - Under **WhatsApp Alerts**, click **Connect WhatsApp**, scan the QR code in **WhatsApp → Linked Devices → Link a Device**, enter a recipient number (`923001234567`), and click **Send WhatsApp alert**.

---

## 5. Running Stages via CLI Inside Docker

```bash
# Re-run Olostep competitor investigation
docker compose exec picked python3 services/investigate_competitor_gap.py --refresh

# Re-run Browser Use customer journey
docker compose exec picked python3 services/simulate_customer_journey.py --refresh

# Recompile dashboard action plan & bundle
docker compose exec picked python3 services/build_action_plan.py

# Validate workspace links & stage contracts
docker compose exec picked python3 -I _tools/links.py
```

---

## 6. Local Non-Docker Development (Optional)

If you prefer running Node + Python directly on your host:

```bash
pip install -r requirements.txt
python -m camoufox fetch
playwright install chromium

cd app
corepack enable
corepack pnpm install
corepack pnpm --filter @picked/types build && \
  corepack pnpm --filter @picked/errors build && \
  corepack pnpm --filter @picked/db build && \
  corepack pnpm --filter @picked/utils build && \
  corepack pnpm --filter @picked/services build && \
  corepack pnpm --filter @picked/ui build && \
  corepack pnpm --filter @picked/agent build

cd apps/web
corepack pnpm exec next dev --turbo --port 3000
```
