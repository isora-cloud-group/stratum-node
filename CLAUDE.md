# CLAUDE.md — Stratum-Node Guidelines & Architecture Directives

> **"Isolation by design, not by discipline."**

## Repository Overview
`stratum-node` provides a hardened, multi-stage Alpine runtime (`node:22-alpine`) for **Node.js 22 LTS** workloads (`v3.1.0`) operating as a **Tier 3 Consumer Workload** across all **three exclusive Stratum deployment modes** (`delegated`, `isolated`, `test`).

## Architectural Constraints (Strict Invariants)
1. **Explicit Compose Profiles (Zero Unprofiled Services):**
   - Every service in `docker-compose.yml` and `docker-compose.outbound.yml` MUST declare an explicit `profiles:` list (`delegated`, `isolated`, `test`). Never combine exclusive modes concurrently, and never reintroduce retired profiles (`multi-org*`, `unique-org*`, `standalone`, `all`).
   - Use YAML anchors (`x-defaults`, `x-app-env`, `x-app-labels`, `x-app-common`) to eliminate duplication.
2. **Linux Kernel Network Namespace & `DOCKER-USER` Confinement:**
   - Never attach any `stratum-node` container to `stratum_dmz`, `stratum_tunnel`, `stratum_database_internal`, or org bays (`stratum_<org>_ingress`).
   - Never declare `internal: true` on externally owned networks (`tenant_network`, `stratum_outbound`).
   - `app_internal` (`stratum_${APP_PROJECT:-node}_internal`) MUST declare `driver: bridge`, `internal: true`, `enable_ipv6: false`.
   - `app-delegated` attaches ONLY to `tenant_network` (`stratum_${TENANT_ORG}_internal`).
   - `app-isolated` bridges `tenant_network` + `app_internal`; dedicated `postgres` and `valkey` attach **exclusively** to `app_internal`.
   - Optional internet egress via `docker-compose.outbound.yml` attaches **exclusively** `app-delegated` or `app-isolated` to `stratum_outbound` (`external: true`)—never engines, never `test` mode.
3. **Zero Public Ports (`0.0.0.0` / `::` Prohibited, ADR-0007):**
   - Production modes (`delegated`, `isolated`) NEVER publish host ports.
   - Only `app-test` (`profiles: ["test"]`) binds `127.0.0.1:${APP_LOCAL_PORT:-3000}:${APP_PORT:-3000}` via `app_internal` + `test_local` (`enable_icc=false`).
4. **1:1 Env Contract & Valkey 8.1 ACLs (`ADR-0005`):**
   - Every `${VAR}` interpolated in `docker-compose*.yml` MUST exist in `.env.example` and vice versa (verified by `stratum-core/tests/validate_specs.py` — zero `:latest`).
   - `delegated` points DB to `stratum-database-nginx:5432` and cache to Org `valkey:6379` using `CACHE_USER` (`REDIS_USERNAME`) and `CACHE_PREFIX` (`REDIS_PREFIX`); `isolated`/`test` point to private `postgres:5432` (`scram-sha-256`, `read_only: true`) and `valkey:6379` (`valkey/valkey:8.1-alpine`, BSD-3-Clause, `user: "999:1000"`, `read_only: true`, `/tmp/users.acl` `0600` with `user default off`, `user healthcheck on >$VALKEY_HEALTHCHECK_PASSWORD -@all +ping`, and prefix-scoped app user blocking `ACL`, `CONFIG`, `MODULE`, `DEBUG`, `SHUTDOWN`, `SAVE`, `BGSAVE`, `BGREWRITEAOF`, `REPLICAOF`, `SLAVEOF`, `KEYS`).
   - `src/index.js` verifies Valkey ACL authentication (`AUTH <user> <password>` + `PING`) in `/ready` via zero-dependency `probeValkey` (`node:net`).
5. **Container Hardening & Multi-Stage Build:**
   - Multi-stage `Dockerfile` (`builder` + `runner`), non-root `USER node` (UID `1000`), `/sbin/tini` entrypoint with `exec` in `CMD` (no duplicate Compose `init: true`).
   - `HEALTHCHECK` MUST return `|| exit 1` (never `|| exit 0`).
   - App containers enforce `read_only: true`, `tmpfs /tmp` (`nosuid,nodev,noexec`), `cap_drop: [ALL]`, `no-new-privileges:true`, and `pids_limit: 200`.

## Validation Commands
```bash
# Validate all 3 modes and outbound override:
for m in delegated isolated test; do
  docker compose --env-file .env.example --profile "$m" config --quiet
done
docker compose --env-file .env.example -f docker-compose.yml -f docker-compose.outbound.yml --profile delegated config --quiet
docker compose --env-file .env.example -f docker-compose.yml -f docker-compose.outbound.yml --profile isolated config --quiet

# Run zero-dependency diagnostic server unit tests:
node --check src/index.js && node --test tests/index.test.js
```

## Attribution & Legal
- **Architect, Designer & Project Owner:** Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group *(architect and designer; not the code creator)*
- **Code Generation & AI Engineering:** Google Antigravity AI · DeepSeek *(initial v1 code generation)*
- **License:** Apache License, Version 2.0 (Apache-2.0) — see `THIRD-PARTY-NOTICES.md`
- **Version:** 3.1.0
