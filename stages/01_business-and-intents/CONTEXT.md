# 01_business-and-intents - Onboard business and generate intents

One job: capture one real Lahore business profile, target customer personas, and realistic local customer-intent queries before running AI engines.

## Inputs
- Working (this run): `../../setup/questionnaire.md`
- Working (template copy): `../../_templates/business-brief.json`
- Reference (every run): `../../_shared/data-model.md`
- Reference (every run): `../../_shared/oss-reuse-map.md`

Do NOT load: downstream AI results, Olostep caches, Browser Use traces, or full `_shared/` docs unrelated to setup/schemas.

## Process
1. If `setup/questionnaire.md` is missing the target business name or URL, stop and ask before proceeding.
2. Instantiate `business.json` matching the `Business` schema in `data-model.md` (optional: run Olostep `Map`/`Scrape` on `websiteUrl` if description/category is sparse).
3. Generate 2–3 realistic `Persona` objects in `personas.json` (at least one primary demo persona, e.g., budget student or family diner in Gulberg/DHA).
4. Generate 10–15 `IntentQuery` items in `queries.json` spanning `recommendation`, `comparison`, `nearby`, `budget`, `family`, and `service` categories (reusing prompt patterns from Vigie / AI Visibility Checker).

## Outputs
- `business.json` -> `output/`
- `personas.json` -> `output/`
- `queries.json` -> `output/`
- `check.md` -> `output/`

## Check
Human or schema check confirms `business.json` points to a real Lahore business URL with >=2 competitors, `personas.json` has >=1 clear objective, and `queries.json` contains 10–15 natural local search prompts (zero generic SEO filler). Write `pass` or `fail: <why>` on line 1 of `output/check.md`.
