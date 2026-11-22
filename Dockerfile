# ==============================================================================
# STRATUM-NODE — Multi-Stage Agnostic Workload Container Builder
# Hardened for Stratum Sovereign Multi-Tenant & Unique-Org Architecture
# ==============================================================================
# Stratum provides the container runtime, process reaping, and network boundary.
# Application code and dependencies are placed into src/ by the developer or CI.

ARG NODE_IMAGE_TAG=22-alpine

# ------------------------------------------------------------------------------
# Stage 1: Builder (Installs production dependencies cleanly when present)
# ------------------------------------------------------------------------------
FROM node:${NODE_IMAGE_TAG} AS builder
WORKDIR /app

COPY src/ ./src/

RUN if [ -f src/package.json ]; then \
        if [ -f src/package-lock.json ]; then \
            npm --prefix /app/src ci --omit=dev --ignore-scripts; \
        else \
            npm --prefix /app/src install --omit=dev --ignore-scripts --no-audit --no-fund; \
        fi; \
    fi

# ------------------------------------------------------------------------------
# Stage 2: Hardened Non-Root Runtime Runner
# ------------------------------------------------------------------------------
FROM node:${NODE_IMAGE_TAG} AS runner
WORKDIR /app

# Install minimal process reaper and HTTP healthcheck binary
# hadolint ignore=DL3018
RUN apk add --no-cache tini curl libc6-compat

# Copy prepared source and production dependencies owned by non-root UID 1000
COPY --from=builder --chown=node:node /app/src ./src/

# Drop privileges permanently to built-in unprivileged user 'node' (UID 1000)
USER node

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    HOME=/tmp \
    NPM_CONFIG_CACHE=/tmp/.npm

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3000}/health" || curl -fsS "http://127.0.0.1:${PORT:-3000}/" || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "if [ -f src/package.json ] && grep -q '\"start\"' src/package.json; then exec npm --prefix /app/src start; elif [ -f src/index.js ]; then exec node src/index.js; elif [ -f src/server.js ]; then exec node src/server.js; elif [ -n \"$NODE_ENTRYPOINT\" ] && [ -f \"$NODE_ENTRYPOINT\" ]; then exec node \"$NODE_ENTRYPOINT\"; else echo '[Stratum-Node] Waiting for application code in src/...' && exec tail -f /dev/null; fi"]
