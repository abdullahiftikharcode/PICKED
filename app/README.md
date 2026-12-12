# PICKED Platform Monorepo (`app/`)

This workspace contains the Next.js dashboard, browser discovery agent, and shared TypeScript packages powering PICKED.

See the root [README.md](../README.md) for architecture, how **Olostep** is used for web evidence investigation, and quickstart commands.

## Packages

| Package | Path | Role |
|---|---|---|
| `@picked/web` | `apps/web` | Next.js App Router dashboard (`Overview`, `AI Discovery`, `Why You Lost`, `Customer Journey`, `Setup & Monitoring`) |
| `@picked/agent` | `apps/agent` | Playwright + Camoufox runner for ChatGPT, Perplexity, and Gemini discovery |
| `@picked/services` | `packages/services` | Response analysis, provider connection management, and orchestration helpers |
| `@picked/ui` | `packages/ui` | Shared UI components and design system primitives |
| `@picked/utils` | `packages/utils` | URL, favicon, response validation, and provider helpers |
| `@picked/types` | `packages/types` | Shared TypeScript contracts |
| `@picked/errors` | `packages/errors` | Typed error classes |
| `@picked/db` | `packages/db` | Drizzle schema & optional database persistence helpers |
