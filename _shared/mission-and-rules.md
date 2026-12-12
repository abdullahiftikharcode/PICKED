# PICKED — Mission, Constraints, and Engineering Rules

**Tagline:** *PICKED — Does AI pick your business?*

**Core promise:** PICKED shows a local business whether AI assistants recommend it, who gets recommended instead, why those competitors win, and where a simulated customer journey gets stuck.

This is a 24-hour hackathon build. **Optimize ruthlessly for a polished, believable end-to-end demo for one real Lahore business** rather than a broad production SaaS.

## Hackathon constraints

- **Olostep must do real work** and must be visible in the architecture and demo. Do not replace Olostep with another crawler in the main demo.
- Judging emphasizes: (1) whether a local business would actually use the product, (2) how well Olostep is used, and (3) demo polish.
- Reuse, fork, copy, adapt, merge, or wrap existing open-source repositories whenever that saves time.
- Do not rebuild AI-provider runners, browser automation, dashboards, metrics, queues, notifications, crawlers, or auth from scratch.
- When shipping code from an OSS repository, retain its required license/notice files.

## Non-goals (exclude until P0 + P1 are complete)

- Automated website rewriting or deployment
- Automated directory or Google Business Profile listing edits
- Full review ingestion from every platform
- Billing, subscriptions, or multi-tenant auth
- Hundreds of businesses or scheduled weekly infra
- Complex RAG platform or long-term analytics infra
- Custom browser-stealth or AI-provider scraping from scratch

## Engineering rules

- Prefer TypeScript inside the primary `app/` Next.js workspace; avoid unnecessary microservices.
- Keep all PICKED-specific logic behind small modules/services (`investigate_competitor_gap`, `simulate_customer_journey`).
- Use strict structured JSON between stages and agents.
- Cache AI responses and Olostep evidence with timestamps so demo reruns are fast and reproducible.
- Store `sourceUrl` and raw evidence for every claim.
- Never invent causality from one source; label suggestive explanations as **"likely reason"**.
- Keep API keys only in environment variables; never commit provider session data, WhatsApp auth state, or secrets.

## Licensing and attribution

| Component | Repository | License | Role |
|---|---|---|---|
| PICKED Platform (`app/`) | https://github.com/abdullahiftikharcode/PICKED | MIT | Primary AI visibility workspace & dashboard |
| Elmo | https://github.com/elmohq/elmo | MIT | Reference / metrics & citation-gap logic |
| Vigie | https://github.com/Jacckisback/vigie-ai-visibility-tracker | MIT | Metrics / prompt template reference |
| AI Visibility Checker | https://github.com/adrianakligman/ai-visibility-checker | MIT | Local query / scoring reference |
| Browser Use | https://github.com/browser-use/browser-use | MIT | Customer journey simulation |
| Skyvern | https://github.com/Skyvern-AI/skyvern | AGPL-3.0 | Alternative browser agent |
| Crawl4AI | https://github.com/unclecode/crawl4ai | Apache-2.0 | Optional crawler fallback |
| LangGraph | https://github.com/langchain-ai/langgraph | MIT | Optional orchestration |
| WAHA | https://github.com/devlikepro/waha | Apache-2.0 | WhatsApp transport |
| Evolution API | https://github.com/evolution-foundation/evolution-api | Apache-2.0 + additional conditions | WhatsApp alternative |
| Olostep | https://olostep.com | Hackathon service/API | Required live web evidence layer |

## Hackathon demo script (2–3 minutes)

1. **Opening:** *"People ask AI where to eat, visit, shop, or get treated. Local businesses can't see whether AI sends those customers to them or their competitors."*
2. Enter one real Lahore business and show generated local customer queries.
3. Run ChatGPT / Perplexity / Gemini and show mentioned vs. not mentioned, competitor rankings, and citations.
4. Click **Why?** and show Olostep evidence from real web pages.
5. Run one customer persona against the business website and show one meaningful friction point.
6. Show 3 prioritized actions.
7. Trigger/send a WhatsApp alert.
8. **Closing:** *"PICKED doesn't just tell a business whether AI sees it. It explains why customers are going somewhere else."*

## Definition of done

**Build the demo first. Refactor never.** Done means a judge watches one uninterrupted demo seeing: a real Lahore business -> realistic local queries -> ChatGPT/Perplexity/Gemini results -> winning competitors + cited sources -> Olostep web evidence -> Browser Use journey friction -> 3 prioritized actions -> WhatsApp alert.
