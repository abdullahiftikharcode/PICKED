# 03_olostep-investigation - Investigate competitor wins with Olostep

One job: use Olostep (`Search`, `Scrape`, `Crawl`/`Map`, `Answer`, `Batch`) to gather live web evidence explaining why winning competitors beat the target business.

## Inputs
- Working (this run): `../01_business-and-intents/output/business.json`
- Working (this run): `../02_ai-discovery/output/visibility-summary.json`
- Working (this run): `../02_ai-discovery/output/ai-results.json`
- Reference (every run): `../../_shared/data-model.md`
- Reference (every run): `../../_shared/mission-and-rules.md`

Do NOT load: Browser Use outputs, WAHA configs, or unrelated stages.

## Process
1. If Stage 02 `check.md` is not `pass`, stop.
2. Extract top winning competitors and recurring citation URLs/domains from `visibility-summary.json`.
3. Run `investigate_competitor_gap(business, ai_results)` via **Olostep** (required core layer — never swap out for another crawler):
   - **Scrape / Batch:** inspect key cited third-party pages and competitor landing pages.
   - **Search:** discover local directories, "best of Lahore/Gulberg" roundups, and review listings.
   - **Crawl / Map:** inspect the target business website vs. winning competitor site structure/metadata.
   - **Answer (optional):** synthesize sourced comparisons with explicit citations.
4. Cache raw timestamped Olostep responses in `olostep-cache.json`, emit `Evidence[]` in `evidence.json`, and build `GapExplanation[]` in `gap-explanations.json` (using *"likely reason"* whenever causality is suggestive).

## Outputs
- `olostep-cache.json` -> `output/`
- `evidence.json` -> `output/`
- `gap-explanations.json` -> `output/`
- `check.md` -> `output/`

## Check
Audit confirms every `GapExplanation` cites >=1 real Olostep-fetched `sourceUrl` from `evidence.json`, carries `collectedAt` timestamps, and makes zero unsupported causal claims. Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
