# CLAUDE.md — Stratum-Node Guidelines & Architecture Directives

> **«Aislamiento por diseño, no por disciplina»** — *(“Isolation by design, not by discipline”)*

## Repository Overview
`stratum-node` provides a hardened, production-grade boilerplate for **Node.js 20/22+ LTS** workloads operating as a pure **Tier 3 Consumer Workload** inside the **Stratum Sovereign Multi-Tenant Architecture**.

## Architectural Constraints
1. **Network Confinement:**
   - Attached exclusively to `stratum_${TENANT_ORG}_internal`.
   - Never exposes host ports; ingress is mediated by the organization Nginx router.
2. **Persistence & Cache:**
   - Relational/Document DB: `stratum-database-nginx` (via Split-Horizon).
   - In-Memory Cache: Dedicated sovereign local Redis container (`redis:6379`).
3. **Container Security:**
   - Multi-stage build on Alpine Linux.
   - Non-root user execution (`node`).
   - Tini init process for zombie reaping and signal forwarding.
   - `cap_drop: [ALL]`, `no-new-privileges: true`.

## Attribution & Legal
- **Author & Copyright:** Sandra Gabriela Puerto Torres / Isora Cloud Group
- **License:** Apache License, Version 2.0 (Apache-2.0)
- **Version:** 1.0.0
