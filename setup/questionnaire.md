# Setup Questionnaire — One-Time Hackathon Factory Config

Fill this out once before running Stage 01. Keep secrets only in `.env` (never commit session data or keys).

## 1. Target Lahore Demo Business
- **Business name:** SMASH
- **Website URL:** https://www.smashlahore.pk/
- **Category:** Smash burgers / fast-casual restaurant
- **Neighborhood / City:** Gulberg / MM Alam Road, Lahore
- **Known local competitors (2–4):** MEG, Zoro Burger, Brim Burgers, Daily Deli Co.

## 2. Target Customer Persona (for Stage 01 & Stage 04)
- **Persona name:** Budget-conscious Lahore student
- **Objective:** Find a smash burger meal under PKR 2,000 in Gulberg, verify menu prices, branch location/hours, and figure out how to order online.
- **Constraints:** `["Lahore", "Gulberg", "under PKR 2000", "price-sensitive", "mobile-first"]`

## 3. Environment & Provider Accounts (`.env` / local sessions)
- [x] `OLOSTEP_API_KEY` configured (required for Stage 03)
- [x] `GEMINI_API_KEY` / `OPENAI_API_KEY` configured for PICKED response analysis & Browser Use (`gemini-3.5-flash-lite`, with automatic fallback to other Gemini models)
- [x] ChatGPT and Gemini guest providers verified via PICKED Camoufox runner (with interactive Perplexity/Gemini login available on `/monitoring`)
- [ ] *(P1 only)* WAHA Docker container running + QR-linked WhatsApp session + test recipient number (Stage 06)
