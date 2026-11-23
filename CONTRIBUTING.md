# Contributing to Stratum-Node

Thank you for contributing to Stratum-Node!

## Architectural Rules
1. **Zero Public Ports:** Production modes (`delegated`, `isolated`) publish no host ports. Only `--profile test` binds `127.0.0.1`.
2. **Three Exclusive Modes:** Every service in `docker-compose.yml` and `docker-compose.outbound.yml` must declare explicit `profiles:` (`delegated`, `isolated`, `test`). Legacy profiles are forbidden.
3. **Persistence Boundary & Sovereign Valkey ACL:** `delegated` resolves PostgreSQL to `stratum-database-nginx:5432` and Org Valkey to `valkey:6379` with `<org>_<app>` prefix ACLs; `isolated`/`test` confine dedicated `postgres` and `valkey` inside `app_internal`.
4. **Non-Root & Read-Only Hardening:** Containers run as `node` (`UID 1000`), `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, and 1:1 `.env.example` parity against `main` branch CI.
