# Worker image (also runs the one-off migration). Built from the repository root:
# docker build -f apps/worker/Dockerfile .
# Node runs the TypeScript sources through tsx, as in development and in the experiment, so
# there is no build step. Chromium is the headless shell only: that is what chromium.launch()
# runs headless, and the official Playwright image would add Firefox, WebKit and ffmpeg
# (see docs/decisions.md for the size comparison).

FROM node:24.11.1-bookworm-slim
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN corepack enable
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/worker/package.json apps/worker/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
COPY packages/storage/package.json packages/storage/
# --ignore-scripts: the worker's postinstall would download the full Chromium too.
RUN pnpm install --frozen-lockfile --prod --ignore-scripts --filter @squint/worker...
# The headless shell matching the playwright package, plus the system libraries and fonts it
# needs (installed with apt, which is why this runs as root before switching users).
RUN pnpm --filter @squint/worker exec playwright install --with-deps --only-shell chromium \
  && rm -rf /var/lib/apt/lists/*

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/worker apps/worker
# Mount point of the storage volume shared with the web app (see apps/web/Dockerfile).
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
WORKDIR /app/apps/worker
# `node --import tsx` instead of the tsx command: one process, so the stop signal reaches the
# worker directly and it can finish the current audit.
CMD ["node", "--import", "tsx", "src/index.ts"]
