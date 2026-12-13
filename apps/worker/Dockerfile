# Worker image (also runs the migrations). Build from the repository root:
# docker build -f apps/worker/Dockerfile .

FROM node:24.11.1-bookworm-slim
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN corepack enable
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/worker/package.json apps/worker/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
COPY packages/storage/package.json packages/storage/
# --ignore-scripts skips postinstall, which would download the full Chromium.
RUN pnpm install --frozen-lockfile --prod --ignore-scripts --filter @squint/worker...
# Only the Chromium headless shell, with the system libraries it needs.
RUN pnpm --filter @squint/worker exec playwright install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/*

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/worker apps/worker
# Storage volume shared with the web app.
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
WORKDIR /app/apps/worker
# One process, so the stop signal reaches the worker directly.
CMD ["node", "--import", "tsx", "src/index.ts"]
