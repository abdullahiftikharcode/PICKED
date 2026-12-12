# @picked/agent



Agent consumes provider jobs from Redis/BullMQ. It drives the product interfaces in a browser, extracts responses and citations, persists them through `@picked/services`, and triggers response analysis.



## Main entry points



- `src/index.ts`: worker process lifecycle.

- `src/worker.ts`: provider queue consumers and execution gate.

- `src/worker/jobHandler.ts`: provider job execution.

- `src/core/providers/`: provider-specific browser behavior.

- `src/lib/browser/`: browser runtime.



## Development



From the repository root, run `pnpm --filter @picked/agent dev` to start the worker. Use `pnpm --filter @picked/agent test` for its tests.



See [ARCHITECTURE.md](../../ARCHITECTURE.md) for the system boundary and [environment config](../../.env.example) for configuration.

