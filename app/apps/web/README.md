# @picked/web

Main authenticated product application built with Next.js App Router and tRPC.

## Responsibilities

- Authentication and organization/workspace management.
- Prompt authoring and submission.
- Triggering provider job groups.
- Reading prompt/analysis data from services and rendering dashboard views.
- Scheduling and provider configuration for workspaces.

## App Structure

- `src/app/(auth)/*`: authenticated product pages (dashboard, prompts, schedule, settings, etc.).
- `src/app/login`, `src/app/signup`: auth pages.
- `src/app/api/trpc/[trpc]`: tRPC handler.
- `src/app/api/auth/[...all]`: Better Auth handler.
- `src/server/api/*`: tRPC context, procedures, middleware, routers.
- `src/lib/*`: auth, rate limiting, export and workspace utilities.
- `src/components/*`: app-level components/dialogs/forms.

## API Router Surface

Defined in `src/server/api/root.ts`:

- `workspace`
- `prompt`
- `location`
- `analysis`
- `agent`
- `internal`

## Scripts

| Command | Description |
| --- | --- |
| `pnpm --filter @picked/web dev` | Start Next.js dev server |
| `pnpm --filter @picked/web build` | Build production bundle |
| `pnpm --filter @picked/web start` | Start built app |
| `pnpm --filter @picked/web preview` | Build + start |
| `pnpm --filter @picked/web typecheck` | TypeScript checks |
| `pnpm --filter @picked/web lint` | Biome lint/check |
| `pnpm --filter @picked/web check` | Biome check |
| `pnpm --filter @picked/web check:write` | Biome write fixes |
| `pnpm --filter @picked/web check:unsafe` | Biome unsafe fixes |
| `pnpm --filter @picked/web db:generate` | Drizzle generate |
| `pnpm --filter @picked/web db:migrate` | Drizzle migrate |
| `pnpm --filter @picked/web db:push` | Drizzle push |
| `pnpm --filter @picked/web db:studio` | Drizzle studio |

## Environment Variables

Validated in `src/env.js`:

- Server side:
  - `DATABASE_URL`
  - `APP_URL`
  - `INTERNAL_CRON_SECRET`
  - `BETTER_AUTH_SECRET`
  - `GOOGLE_CLIENT_ID`
  - `GOOGLE_CLIENT_SECRET`
  - `NODE_ENV`
- Client side:
  - `NEXT_PUBLIC_API_URL`

Additional runtime values consumed through services/db layers include Redis and ClickHouse variables from root `.env`.

## Local Development

1. Ensure root infra is running (`db`, `clickhouse`, `redis`).
2. Apply migrations:

```bash
pnpm db:migrate
```

3. Start the app:

```bash
pnpm --filter @picked/web dev
```

## Dependencies

This app relies on workspace packages:
- `@picked/services`: domain/business operations
- `@picked/db`: schema and DB clients
- `@picked/types`: shared contracts
- `@picked/ui`: shared UI components
- `@picked/utils`: shared helpers
- `@picked/errors`: typed errors

## Development Boundaries

- Keep route handlers/procedures thin; move business logic to `@picked/services`.
- Use `authorizedWorkspaceProcedure` for workspace-scoped actions.
- Use `createRateLimiter` middleware for write-heavy mutations.
