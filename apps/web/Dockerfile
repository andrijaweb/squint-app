# Web app image. Built from the repository root: docker build -f apps/web/Dockerfile .
# The build stage compiles Next.js with `output: "standalone"`; the final image holds only the
# files the server needs (no pnpm, no dev dependencies) and runs as the non-root user `node`.

FROM node:24.11.1-bookworm-slim AS build
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# Manifests first, so dependencies are installed again only when they change.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
COPY packages/storage/package.json packages/storage/
RUN pnpm install --frozen-lockfile --filter @squint/web...

COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
# No runtime variables exist yet; src/lib/env.ts uses placeholders while NEXT_PHASE is the build.
RUN pnpm --filter @squint/web build

FROM node:24.11.1-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
# Mount point of the storage volume shared with the worker (read-only for the web app). An
# empty named volume takes this folder's owner, so both images use uid 1000.
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
