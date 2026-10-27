# Stratum-Node · Enterprise Workload Architecture
*(Node.js 20/22+ LTS · Express / Fastify / Nest / Next.js)*

> *"Isolation by design, not by discipline."*
>
> 📖 **[Manual de Operación y Despliegue Paso a Paso](docs/MANUAL_DE_USO.md)**

[![Platform](https://img.shields.io/badge/Platform-Stratum%20Core%20v2.0-4f46e5?style=for-the-badge&logo=docker&logoColor=white)](#1-overview)
[![Author](https://img.shields.io/badge/Author-Sandra%20Puerto%20%7C%20Isora-f59e0b?style=for-the-badge&logo=linkedin&logoColor=white)](https://stratum.isora.com.co)
[![Node](https://img.shields.io/badge/Node.js-20%20%7C%2022%20LTS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Security](https://img.shields.io/badge/Security-Cap--Drop%20%7C%20No--New--Privileges-emerald?style=for-the-badge)](SECURITY.md)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg?style=for-the-badge)](LICENSE)

**Product Suite:** Stratum Sovereign Multi-Tenant Architecture  
**Repository:** `stratum-node` *(node-stratum)*  
**Component:** `consumer-workload`  
**Pattern:** Stratum Sovereign Consumer (Tier 3)  
**Revision:** 1.0.0  
**Status:** Production  

---

## 1. Overview

`stratum-node` provides a hardened, code-agnostic container environment and runtime for **Node.js (20/22+ LTS / latest)** workloads (Express, Fastify, NestJS, Next.js standalone) engineered to run as a **pure Tier 3 Consumer Workload** within the **Stratum-Core Organization Island Architecture**.

> **Separation of Concerns:** Stratum does not ship application code or pre-imposed package dependencies. Your development team or CI/CD pipeline places or clones the application code directly into `src/`. Stratum handles the Docker runtime, process reaping via Tini, non-root execution (`node`), zero-trust network boundaries, database connectivity, and sovereign in-memory caching.

### Key Architectural Invariants
* **Code-Agnostic & Zero Maintenance:** The Node runtime tag is parameterized via `NODE_IMAGE_TAG` in `.env` (supports `20-alpine`, `22-alpine`, `latest`), preventing image deprecation.
* **Zero Host Ports:** No external port bindings (`ports:` is empty). Ingress arrives exclusively via the organization frontier Nginx router.
* **Internal Network Confinement:** Attached strictly to `stratum_${TENANT_ORG}_internal` (`external: true`). Zero access to `stratum_dmz`.
* **Split-Horizon Persistence:** Connects to PostgreSQL or MongoDB via `stratum-database-nginx` without exposing physical database IPs.
* **Sovereign Local Cache:** Dedicated Redis 7 container for tenant sessions, distributed locks, and event queues (ADR-0003).

---

## 2. Quick Start

```bash
# 1. Provision database for your tenant using Stratum-CLI
stratum db create acme node-api --engine postgres

# 2. Configure environment
cp .env.example .env
nano .env

# 3. Start the workload
docker compose up -d --build

# 4. Expose route through the organization router
stratum route add acme node-api stratum-app-acme-node:3000 --domain api.acme.example.com
```

---

## 3. License & Authorship
- **Author & Copyright:** Sandra Gabriela Puerto Torres / Isora Cloud Group
- **License:** Apache License, Version 2.0 (Apache-2.0)
