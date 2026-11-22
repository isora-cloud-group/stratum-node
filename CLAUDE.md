# CLAUDE.md — Stratum-Node Guidelines & Architecture Directives

> **«Aislamiento por diseño, no por disciplina»** — *(“Isolation by design, not by discipline”)*

## Repository Overview
`stratum-node` provides a hardened, multi-stage Alpine runtime (`node:22-alpine`) for **Node.js 22 LTS** workloads operating as a **Tier 3 Consumer Workload** across all **5 Stratum deployment scenarios** (`multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`, `standalone`).

## Architectural Constraints (Strict Invariants)
1. **Explicit Compose Profiles (Zero Unprofiled Services):**
   - Every service in `docker-compose.yml` MUST declare an explicit `profiles:` list (`multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`, `standalone`). Legacy `all` profile is forbidden.
   - Use YAML anchors (`x-defaults`, `x-app-env`, `x-app-labels`, `x-app-common`) to eliminate duplication.
2. **Linux Kernel Network Namespace & `DOCKER-USER` Confinement:**
   - Never attach any `stratum-node` container to `stratum_dmz` or `stratum_egress`.
   - Never declare `internal: true` on externally owned networks (`tenant_network`, `stratum_applications`, `stratum_outbound`).
   - `app_internal` (`stratum_${APP_PROJECT:-node}_internal`) MUST declare `driver: bridge`, `internal: true`, `enable_ipv6: false`.
   - Dedicated `postgres` and `valkey` engines MUST attach **exclusively** to `app_internal`.
   - `unique-org` / `unique-org-dedicated` web services MUST expose alias `app-${APP_PROJECT:-node}` on `stratum_applications`.
   - Optional internet egress via `docker-compose.outbound.yml` attaches **exclusively** non-standalone web services to `stratum_outbound` (`external: true`)—never engines, never `standalone`.
3. **Zero Public Ports (`0.0.0.0` / `::` Prohibited, ADR-0007):**
   - Production profiles (`multi-org*`, `unique-org*`) NEVER publish host ports.
   - Only `app-standalone` (`profiles: ["standalone"]`) may bind `127.0.0.1:${APP_LOCAL_PORT:-3000}:${APP_PORT:-3000}`.
4. **Persistence & Valkey 8.1 ACLs (ADR-0005):**
   - Shared `multi-org` / `unique-org` point to `stratum-database-nginx`; `*-dedicated` and `standalone` point to private `postgres:5432` (`scram-sha-256`, `read_only: true`) and `valkey:6379` (`valkey/valkey:8.1-alpine`, BSD-3-Clause, `user: "999:1000"`, `read_only: true`, `--aclfile /tmp/users.acl` mode `0600` disabling `ACL`, `CONFIG`, `MODULE`, `DEBUG`, `SHUTDOWN`, `SAVE`, `BGSAVE`, `BGREWRITEAOF`, `REPLICAOF`, `SLAVEOF`, `REDISCLI_AUTH` healthcheck).
   - Never use `:latest` image tags.
5. **Container Hardening & Multi-Stage Build:**
   - Multi-stage `Dockerfile` (`builder` + `runner`), non-root `USER node` (UID `1000`), `/sbin/tini` entrypoint with `exec` in `CMD` (no duplicate Compose `init: true`).
   - `HEALTHCHECK` MUST return `|| exit 1` (never `|| exit 0`).
   - App containers enforce `read_only: true`, `tmpfs /tmp` (`nosuid,nodev,noexec`), `cap_drop: [ALL]` (no `CHOWN`/`SETUID`/`SETGID`), `no-new-privileges:true`, and `pids_limit: 200`.

## Validation Commands
```bash
# Validate all 5 profiles and outbound override:
for p in multi-org multi-org-dedicated unique-org unique-org-dedicated standalone outbound; do
  docker compose --env-file .env.example --profile "$p" config --quiet
done
docker compose --env-file .env.example -f docker-compose.yml -f docker-compose.outbound.yml --profile unique-org config --quiet

# Run zero-dependency diagnostic server unit tests:
node --check src/index.js && node --test tests/
```

## Attribution & Legal
- **Author & Copyright:** Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group
- **AI Engineering:** Google Antigravity AI · DeepSeek
- **License:** Apache License, Version 2.0 (Apache-2.0) — see `THIRD-PARTY-NOTICES.md`
- **Version:** 3.0.0
