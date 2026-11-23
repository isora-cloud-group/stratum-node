# Changelog — Stratum-Node

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [3.1.0] - 2026-11-22

### Added
- **Three Exclusive Modes (`delegated`, `isolated`, `test`):** Refactored `docker-compose.yml` and `docker-compose.outbound.yml` around universal `stratum-org` islands, loopback `--profile test` (`127.0.0.1:${APP_LOCAL_PORT:-3000}:3000`), and `stratum.org`/`stratum.mode`/`stratum.role` labels.
- **Valkey 8.1 ACL Support (`src/index.js` & `valkey`):** Added zero-dependency RESP2 `probeValkey` (`AUTH <user> <password>` + `PING`) in `/ready` reading `CACHE_USER`/`CACHE_PREFIX` (`REDIS_USERNAME`/`REDIS_PREFIX`), updated `valkey` to enforce `user default off`, `user healthcheck -@all +ping` (`VALKEY_HEALTHCHECK_PASSWORD`), and prefix-scoped app ACLs.
- **Branch Normalization & 1:1 Env Parity:** Updated `.github/workflows/ci.yml` target branch to `[main]` (removing stale `master`), enforced 1:1 `.env.example` <-> Compose parity (`APP_TEST_NETWORK`, `CACHE_USER`, `CACHE_PREFIX`, `VALKEY_HEALTHCHECK_PASSWORD`), and added `AUDITORIA*.md` to `.gitignore`.

### Removed
- Retired legacy profiles (`multi-org*`, `unique-org*`, `standalone`, `all`), `stratum_applications`, and `STRATUM_APPLICATIONS_NETWORK`.

---

## [3.0.0] - 2026-11-22

### Added
- **Five-Scenario Explicit Compose Profiles (`docker-compose.yml`):** Refactored Compose with YAML anchors (`x-defaults`, `x-app-env`, `x-app-labels`, `x-app-common`) and zero unprofiled services across `multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`, and `standalone`.
- **Optional Outbound Override (`docker-compose.outbound.yml`):** Off-by-default override attaching **exclusively** the non-standalone web service to `stratum_outbound` (`external: true`), keeping `postgres`, `valkey`, and `standalone` isolated.
- **Dedicated Private Engines (`*-dedicated` & `standalone`):** Added private bridge `app_internal` (`internal: true`, `enable_ipv6: false`), dedicated `postgres:16-alpine` (`scram-sha-256`, `read_only: true`, minimal capabilities), and dedicated `valkey/valkey:8.1-alpine` (BSD-3-Clause, `user: "999:1000"`, `--aclfile /tmp/users.acl`, `REDISCLI_AUTH` healthcheck).
- **Uniform Tier 3 Environment Contract (`.env.example`):** Standardized `APP_PROJECT`, `TENANT_ORG`, `APP_PORT=3000`, `APP_LOCAL_PORT=3000`, `DB_*`, `CACHE_*`, `NODE_IMAGE*`, `POSTGRES_*`, and `STRATUM_CACHE_*` with pinned image versions (zero `:latest`) and `TZ=UTC`.
- **Zero-Dependency Diagnostic Server & Unit Tests:** Added `src/index.js` (`/`, `/health`, `/ready`, `/up` reading both uniform and legacy env vars without leaking secrets) and `tests/index.test.js` (`node --test`).
- **Supply Chain, CI & Legal Governance:** Replaced `.github/workflows/validate-compose.yml` with `.github/workflows/ci.yml` (`branches: [main, master]`, `actionlint`, `hadolint`, `gitleaks`, `trivy`, 5-profile + `outbound` matrix, live `standalone` smoke test), added `.dockerignore`, `.gitattributes`, `renovate.json`, and `THIRD-PARTY-NOTICES.md`.

### Changed
- **Real Multi-Stage `Dockerfile`:** Implemented `builder` + `runner` stages (`node:22-alpine`) with layer-safe dependency handling, `--ignore-scripts` fallback, `exec` signal forwarding under `/sbin/tini`, and removed duplicate Compose `init: true`.
- **Valkey 8.1 Migration (ADR-0005):** Replaced `redis:7-alpine` with `valkey/valkey:8.1-alpine`, adding mandatory queue-draining guidance and nominative **Redis®** trademark notice.
- **Zero Public Ports & Documentation Alignment:** Updated `README.md`, `docs/MANUAL_DE_USO.md`, `SECURITY.md`, `CLAUDE.md`, and `.cursorrules` to v3.0.0 with Linux network namespace + `DOCKER-USER` terminology, Shared Responsibility notice, and `unique-org` gatekeeper instructions (`app-${APP_PROJECT:-node}`).

### Fixed
- **Critical Audit Fix (`NODE-02`):** Fixed `HEALTHCHECK` in `Dockerfile` from masking failures (`|| exit 0`) to real failure exit (`|| exit 1`) and added explicit Compose `healthcheck` in `x-app-common`.
- **Critical Audit Fix (`NODE-01` / `NODE-04` / `NODE-06`):** Removed unnecessary runtime capabilities (`CHOWN`, `SETUID`, `SETGID`) from the non-root UID `1000` Node workload (`cap_drop: [ALL]` only), enforced `read_only: true` + `tmpfs /tmp` (`nosuid,nodev,noexec`) + `pids_limit: 200` + `memswap_limit`, and eliminated Redis CLI `--requirepass` secret exposure in process args.

---

## [1.0.0] - 2026-10-27
### Added
- Initial release of the Stratum Node.js workload boilerplate.
- Node.js 22 LTS Alpine Dockerfile with Tini init.
- Sovereign local Redis 7 integration for tenant caching and event bus.
- Split-Horizon database routing to PostgreSQL/MongoDB via Stratum Core.
- Comprehensive step-by-step user manual in `docs/MANUAL_DE_USO.md`.
- CI/CD workflow for Docker Compose syntax validation.
- Standard governance, security, and AI rules (`CLAUDE.md`, `.cursorrules`).
