# Stratum-Node · Enterprise Workload Architecture
*(Node.js 22 LTS · Express / Fastify / NestJS / Next.js Standalone)*

> **«Aislamiento por diseño, no por disciplina»** — *(“Isolation by design, not by discipline”)*  
>  
> *Stratum es una arquitectura de referencia y un conjunto de herramientas para operar múltiples organizaciones (inquilinos) sobre una misma infraestructura, con aislamiento mediante namespaces de red del kernel Linux y firewall `DOCKER-USER`. Está diseñada para reducir la dependencia de la disciplina operativa en el aislamiento entre inquilinos, y no constituye garantía de resultado.*
>
> 📖 **[Manual de Operación y Despliegue Paso a Paso](docs/MANUAL_DE_USO.md)** · 📜 **[Third-Party Notices (Valkey / PostgreSQL / Licenses)](THIRD-PARTY-NOTICES.md)**

[![Platform](https://img.shields.io/badge/Platform-Stratum%20v3.0-4f46e5?style=for-the-badge&logo=docker&logoColor=white)](#1-overview)
[![Author](https://img.shields.io/badge/Copyright%20%26%20Architect-Sandra%20Gabriela%20Puerto%20Torres%20(SGPT)-f59e0b?style=for-the-badge&logo=shield&logoColor=white)](https://sandrapuerto.com)
[![Distributor](https://img.shields.io/badge/Distributor-Isora%20Cloud%20Group-0ea5e9?style=for-the-badge&logo=cloud&logoColor=white)](https://stratum.isora.com.co)
[![Node](https://img.shields.io/badge/Node.js-22%20LTS%20Alpine-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Cache](https://img.shields.io/badge/Cache-Valkey%208.1%20ACL%20(BSD--3)-dc2626?style=for-the-badge&logo=linux&logoColor=white)](#2-five-deployment-scenarios)
[![Security](https://img.shields.io/badge/Security-Zero%20Public%20Ports%20%7C%20ReadOnly-emerald?style=for-the-badge)](SECURITY.md)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg?style=for-the-badge)](LICENSE)

**Product Suite:** Stratum Sovereign Multi-Tenant Architecture  
**Repository:** `stratum-node` *(node-stratum)*  
**Component:** `consumer-workload`  
**Pattern:** Stratum Sovereign Consumer (Tier 3)  
**Revision:** 3.0.0  
**Status:** Production  

---

## 1. Overview

`stratum-node` provides a hardened, code-agnostic multi-stage container runtime (`node:22-alpine`) for **Node.js 22 LTS** APIs and web services (Express, Fastify, NestJS, Next.js standalone) engineered as a **Tier 3 Consumer Workload** within the Stratum Platform.

> **Separation of Concerns:** Your team places application code into `src/`. When no custom `package.json` is present, Stratum's built-in zero-dependency HTTP server (`src/index.js`) answers `/`, `/health`, `/ready`, and `/up` out of the box. Stratum provides multi-stage image builds, non-root `node` (`UID 1000`) execution, Tini PID 1 signal forwarding, immutable `read_only: true` rootfs, `cap_drop: [ALL]`, Linux kernel network namespace confinement, and explicit scenario profiles.

### Key Architectural Invariants
* **Explicit Five-Scenario Profiling (Zero Unprofiled Services):** Every service in `docker-compose.yml` declares an explicit `profiles:` list (`multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`, `standalone`). Never deploy without `--profile` or `COMPOSE_PROFILES`.
* **Zero Public Ports (`0.0.0.0` / `::` Prohibited, ADR-0007):** All production profiles (`multi-org*`, `unique-org*`) publish zero host ports. Only `--profile standalone` binds `127.0.0.1:${APP_LOCAL_PORT:-3000}:${APP_PORT:-3000}` strictly on loopback.
* **Linux Kernel Network Namespace & `DOCKER-USER` Confinement:** Workloads never join `stratum_dmz` or `stratum_egress`. Dedicated engines (`postgres`, `valkey`) live strictly inside `app_internal` (`internal: true`, `enable_ipv6: false`). Optional outbound egress via `docker-compose.outbound.yml` attaches **only** the non-standalone web container to `stratum_outbound` (`enable_icc=false`, `DOCKER-USER` filtered).
* **Valkey 8.1 ACL Engine (BSD-3-Clause, ADR-0005):** Dedicated cache uses `valkey/valkey:8.1-alpine` as `user: "999:1000"`, `read_only: true`, `--aclfile /tmp/users.acl` (`0600`) disabling `ACL`, `CONFIG`, `MODULE`, `DEBUG`, `SHUTDOWN`, `SAVE`, `BGSAVE`, `BGREWRITEAOF`, `REPLICAOF`, `SLAVEOF`, and `REDISCLI_AUTH` healthcheck.
* **Pinned Versioning (Zero `:latest`):** All images (`NODE_IMAGE_TAG=22-alpine`, `POSTGRES_VERSION=16-alpine`, `STRATUM_CACHE_VERSION=8.1-alpine`) are pinned in `.env.example` and managed via `renovate.json`.

---

## 2. Five Deployment Scenarios

| Profile (`--profile`) | App Service | Database / Cache Routing | Networks Attached |
|---|---|---|---|
| `multi-org` | `app-multi-org` | `DB_HOST=stratum-database-nginx` · `CACHE_HOST=valkey` (org island) | `tenant_network` (`stratum_${TENANT_ORG}_internal`) |
| `multi-org-dedicated` | `app-multi-org-dedicated` | `DB_HOST=postgres:5432` · `CACHE_HOST=valkey:6379` (private) | `tenant_network` + `app_internal` (`internal: true`) |
| `unique-org` | `app-unique-org` | `DB_HOST=stratum-database-nginx` (via gatekeeper) · optional `CACHE_PASSWORD` | `stratum_applications` (alias `app-${APP_PROJECT:-node}`) |
| `unique-org-dedicated` | `app-unique-org-dedicated` | `DB_HOST=postgres:5432` · `CACHE_HOST=valkey:6379` (private) | `stratum_applications` (alias `app-${APP_PROJECT:-node}`) + `app_internal` |
| `standalone` | `app-standalone` | `DB_HOST=postgres:5432` · `CACHE_HOST=valkey:6379` (local dev) | `app_internal` + loopback `127.0.0.1:${APP_LOCAL_PORT}:3000` |

> [!WARNING]
> **Mandatory Queue Drain Notice (Redis → Valkey Migration):**  
> Stratum operates its in-memory cache/queue broker without disk persistence (`--save "" --appendonly no`, ADR-0003 / ADR-0005). Before migrating an existing workload from legacy Redis to **Valkey 8.1**, drain all active queues and background jobs cleanly. Compatibility aliases (`redis`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`) are preserved strictly as **nominative references** to the RESP2/RESP3 wire protocol (see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

---

## 3. Quick Start

```bash
# 1. Configure uniform environment contract
cp .env.example .env && chmod 600 .env

# 2a. Multi-Org Standard (after stratum org create & stratum db create)
docker compose --profile multi-org up -d --build
stratum route add acme node-api stratum-app-acme-node:3000 --domain api.acme.example.com

# 2b. Unique-Org Dedicated (NPM Custom Nginx: X-Stratum-Upstream "app-node", X-Stratum-Port "3000")
docker compose --profile unique-org-dedicated up -d --build

# 2c. Standalone Local Testing (bound strictly to 127.0.0.1:3000)
docker compose --profile standalone up -d --build
curl -fsS http://127.0.0.1:3000/health

# Optional Internet Egress (web service ONLY; never engines or standalone)
docker compose -f docker-compose.yml -f docker-compose.outbound.yml --profile unique-org up -d
```

---

## 4. Shared Responsibility & Legal Notice

* **Shared Responsibility:** In standard `multi-org` (`stratum_${TENANT_ORG}_internal`) and `unique-org` (`stratum_applications`), co-located applications share an internal bridge. Stratum enforces cross-organization network namespace isolation, `DOCKER-USER` kernel egress controls, and container hardening; **operators assume shared responsibility for intra-network lateral risk** by enforcing least-privilege per-service database roles (`<org>_<service>`) and using `*-dedicated` profiles for high-risk workloads.
* **No Guarantee of Outcome (Obligación de medio, no de resultado):** Provided "AS IS" under Apache-2.0. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for upstream container licenses (including informational SSPL v1 review notes when connecting to shared MongoDB 8.0).

---

## 5. Authorship, Attribution & License

* **Author, Architect & Copyright:** Sandra Gabriela Puerto Torres (SGPT) — [https://sandrapuerto.com](https://sandrapuerto.com)
* **Distributor & Brand:** Isora Cloud Group — [https://stratum.isora.com.co](https://stratum.isora.com.co)
* **AI Engineering Support:** **Google Antigravity AI** (lead agentic architecture & hardening) · **DeepSeek** (initial v1 synthesis)
* **Contacts:** [contact@isora.com.co](mailto:contact@isora.com.co) · [security@isora.com.co](mailto:security@isora.com.co) · [legal@isora.com.co](mailto:legal@isora.com.co)
* **License:** Apache License, Version 2.0 ([Apache-2.0](LICENSE))
