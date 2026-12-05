# syntax=docker/dockerfile:1.7
# News Nation Today — website + admin portal image (Next.js, standalone)
#
# Nothing about where it runs is baked in — one image, any domain. Set these
# when the container starts (`docker run -e`, --env-file, or your platform):
#
#   API_URL            the Go API, as this server reaches it, ending in /api/v1
#                      e.g. https://api.nationnewstoday24.com/api/v1
#                      or   http://newshub-api:8080/api/v1 on a Docker network
#   PUBLIC_API_URL     the API as readers' browsers reach it (admin portal,
#                      view counts). Only needed when it differs from API_URL.
#   REVALIDATE_SECRET  same value as the API's — lets a publish show instantly
#
# Secrets are never baked in: a public Docker Hub image would hand them to
# anyone who pulls it.
#
# Multi-arch: each platform builds natively under buildx (QEMU for the other
# one), because `sharp` — Next's image optimiser — ships per-CPU binaries.

ARG NODE_VERSION=24

# ---------------------------------------------------------------- deps ---
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
# Some native modules expect glibc symbols; this shim keeps them happy on musl.
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# --------------------------------------------------------------- build ---
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Optional: extra image hosts for the optimiser, comma-separated. This one
# is still build-time (Next fixes the optimiser's allow-list when it builds);
# images from other hosts still show, just unoptimised.
ARG NEXT_PUBLIC_IMAGE_HOSTS=""

# The build prerenders a few feeds; with no API reachable here they come out
# empty and refresh themselves within a minute of the container starting.
ENV NEXT_PUBLIC_IMAGE_HOSTS=${NEXT_PUBLIC_IMAGE_HOSTS} \
    NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ------------------------------------------------------------- runtime ---
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# Required at run time: API_URL. See the top of this file.

RUN addgroup -S -g 10001 nextjs && adduser -S -u 10001 -G nextjs -h /app nextjs

# The standalone server, its static assets and /public. Owned by the app user
# because the page cache (.next/cache) is written at run time.
COPY --from=build --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nextjs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nextjs /app/public ./public

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:${PORT}/robots.txt" >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
