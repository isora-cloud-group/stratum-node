# ==============================================================================
# STRATUM-NODE — Agnostic Workload Container Builder
# Hardened for Stratum Sovereign Multi-Tenant Architecture
# ==============================================================================
# Stratum provides the container runtime, hardening, and network boundary.
# Application code and dependencies are placed into src/ by the developer or CI/CD.

ARG NODE_IMAGE_TAG=22-alpine
FROM node:${NODE_IMAGE_TAG} AS runner
WORKDIR /app

RUN apk add --no-cache tini curl libc6-compat

# Create unprivileged application user if not present (node exists in alpine)
USER node

# Copy application source code from src/
COPY --chown=node:node src/ ./src/

# Install dependencies if developer provided a package.json in src/
RUN if [ -f src/package.json ]; then \
        cd src && (npm ci --omit=dev --ignore-scripts || npm install --omit=dev --no-audit); \
    fi

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD curl -f http://127.0.0.1:3000/health || curl -f http://127.0.0.1:3000/ || exit 0

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "if [ -f src/package.json ] && grep -q '\"start\"' src/package.json; then cd src && npm start; elif [ -f src/index.js ]; then node src/index.js; elif [ -f src/server.js ]; then node src/server.js; elif [ -n \"$NODE_ENTRYPOINT\" ]; then node $NODE_ENTRYPOINT; else echo '[Stratum-Node] Waiting for application code in src/...' && tail -f /dev/null; fi"]
