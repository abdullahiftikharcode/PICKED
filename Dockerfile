# syntax=docker/dockerfile:1.7

FROM node:20-bookworm-slim AS base

COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.0 /lambda-adapter /opt/extensions/lambda-adapter

ARG PNPM_VERSION=10.16.0
ARG CAMOUFOX_BROWSER_CHANNEL=official/stable/135.0.1-beta.24

ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1
ENV PICKED_APP_MODE=local
ENV CAMOUFOX_PYTHON_BIN=python3
ENV CAMOUFOX_HEADLESS_MODE=headless
ENV SKIP_ENV_VALIDATION=1
ENV PORT=3000
ENV AWS_LWA_PORT=3000
ENV AWS_LWA_READINESS_CHECK_PATH=/
ENV AWS_LWA_ASYNC_INIT=true

# 1. Install Python 3, system browser libraries for Camoufox + Chromium, and corepack pnpm
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip python3-venv \
    ca-certificates curl fontconfig xvfb \
    libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
    libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
    libgbm1 libasound2 libpangocairo-1.0-0 libpango-1.0-0 libcairo2 \
    libgtk-3-0 libdbus-glib-1-2 libx11-xcb1 libxt6 libxshmfence1 \
    libatomic1 \
    fonts-noto-core fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@${PNPM_VERSION} --activate

WORKDIR /picked

# 2. Install Python intelligence stack (Olostep, Browser Use, Camoufox, Playwright)
COPY requirements.txt ./
RUN python3 -m pip install --no-cache-dir --break-system-packages -r requirements.txt \
  && python3 -m camoufox set "${CAMOUFOX_BROWSER_CHANNEL}" \
  && python3 -m camoufox fetch \
  && python3 -m playwright install --with-deps chromium

# 3. Install & build the JS/TS workspace (cached separately from Stage data)
COPY app/package.json app/pnpm-lock.yaml app/pnpm-workspace.yaml app/.npmrc app/turbo.json app/tsconfig.json ./app/
COPY app/packages ./app/packages
COPY app/apps ./app/apps

WORKDIR /picked/app
RUN pnpm install --no-frozen-lockfile \
  && pnpm --filter @picked/types build \
  && pnpm --filter @picked/errors build \
  && pnpm --filter @picked/db build \
  && pnpm --filter @picked/utils build \
  && pnpm --filter @picked/services build \
  && pnpm --filter @picked/ui build \
  && pnpm --filter @picked/agent build

# 4. Copy PICKED pipeline, ICM docs, and build Next.js production app
WORKDIR /picked
COPY AGENTS.md CONTEXT.md CLAUDE.md GEMINI.md README.md SETUP.md ./
COPY _shared ./_shared
COPY _templates ./_templates
COPY _tools ./_tools
COPY services ./services
COPY setup ./setup
COPY stages ./stages

RUN mkdir -p /picked/app/.picked-storage/auth/connect \
    /picked/app/.picked-storage/auth/identities \
    /picked/app/.picked-storage/auth/sessions \
    /picked/app/.picked-storage/auth/status \
    /picked/app/.picked-storage/runtime \
  && cd /picked/app \
  && DATABASE_URL=postgresql://stub:stub@localhost:5432/picked \
     BETTER_AUTH_SECRET=docker-build-secret \
     INTERNAL_CRON_SECRET=docker-build-secret \
     pnpm --filter @picked/web build \
  && mv /picked/stages /picked/stages-seed \
  && ln -s /tmp/picked-stages /picked/stages \
  && mv /picked/app/.picked-storage /picked/app/.picked-storage-seed \
  && ln -s /tmp/picked-storage /picked/app/.picked-storage

EXPOSE 3000

CMD ["sh", "-c", "mkdir -p /tmp/picked-stages /tmp/picked-storage/auth/connect /tmp/picked-storage/auth/identities /tmp/picked-storage/auth/sessions /tmp/picked-storage/auth/status /tmp/picked-storage/runtime && if [ ! -f /tmp/picked-stages/.seeded ]; then cp -r /picked/stages-seed/. /tmp/picked-stages/ && cp -r /picked/app/.picked-storage-seed/. /tmp/picked-storage/ 2>/dev/null || true; touch /tmp/picked-stages/.seeded; fi && cd /picked/app/apps/web && if [ -x ./node_modules/.bin/next ]; then exec ./node_modules/.bin/next start -H 0.0.0.0 -p 3000; else exec npx next start -H 0.0.0.0 -p 3000; fi"]
