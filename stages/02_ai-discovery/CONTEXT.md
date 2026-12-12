# 02_ai-discovery - Query AI engines and score gaps

One job: run the generated customer-intent queries across ChatGPT, Perplexity, and Gemini via PICKED's browser runner and extract mentions, rankings, competitors, and citations.

## Inputs
- Working (this run): `../01_business-and-intents/output/business.json`
- Working (this run): `../01_business-and-intents/output/queries.json`
- Reference (every run): `../../_shared/data-model.md`
- Reference (every run): `../../_shared/oss-reuse-map.md`

Do NOT load: `01_business-and-intents/output/personas.json`, Olostep caches, or Browser Use outputs.

## Process
1. If `business.json` or `queries.json` is missing/empty, or `01_business-and-intents/output/check.md` is not `pass`, stop.
2. Execute queries against **ChatGPT**, **Perplexity**, and **Gemini** using PICKED's Playwright + Camoufox provider runners (reuse cached responses if fresh for demo speed).
3. Parse and store `AIResult[]` in `ai-results.json` with `collectedAt` timestamps, `businessMentioned`, `recommended`, `position`, `competitors[]`, and `citations[]`.
4. Compute transparent metrics in `visibility-summary.json` (mention rate, recommendation rate, average position, competitor pressure, top cited domains/URLs) using Elmo/Vigie scoring logic.

## Outputs
- `ai-results.json` -> `output/`
- `visibility-summary.json` -> `output/`
- `check.md` -> `output/`

## Check
Verification script or human confirms all 3 engines (`chatgpt`, `perplexity`, `gemini`) have timestamped results, competitor rankings and citation URLs are extracted, and at least one competitor/citation gap exists for Stage 03. Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
