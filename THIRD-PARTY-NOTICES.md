# Third-Party Notices & Upstream Container Licenses — Stratum-Node

> **Informational Notice — Not Legal Advice:**  
> Stratum-Node (the workload Compose templates, Dockerfile, diagnostic server, and documentation created by **Sandra Gabriela Puerto Torres (SGPT)** / **Isora Cloud Group**) is distributed under the **Apache License, Version 2.0 (Apache-2.0)**. When deploying `stratum-node`, operators pull and execute upstream third-party container images from their respective distributors under each project's own license terms.  
>  
> This inventory summarizes the declared upstream licenses for planning and transparency **without offering legal opinions**. Before offering any Stratum deployment as a hosted or commercial managed service to external third parties, review flagged items (`[LEGAL-REVIEW-REQUIRED]`) with qualified intellectual property counsel.

---

## 1. Images Orchestrated Directly by `stratum-node`

| Image / Project | Role in `stratum-node` | Upstream License | Managed Commercial Deployment Flag |
| :--- | :--- | :--- | :--- |
| **`node:22-alpine`** | Node.js 22 LTS runtime & multi-stage builder | **MIT** (Node.js) on **Alpine Linux** (**MIT** + GPLv2/LGPL/MPL base userland utilities) | Permissive Node.js license; review standard Alpine/GPL binary redistribution obligations if publishing derivative images. |
| **`valkey/valkey:8.1-alpine`** | Dedicated in-memory cache, locks & queues (`*-dedicated`, `standalone`, replaces Redis) | **BSD-3-Clause** (Linux Foundation) | Permissive OSI license. Resolves the RSALv2 / SSPLv1 / AGPLv3 restrictions introduced in upstream Redis >= 7.4. Retain upstream copyright and BSD-3-Clause notices. |
| **`postgres:16-alpine`** | Dedicated relational persistence engine (`*-dedicated`, `standalone`) | **PostgreSQL License** (Permissive, MIT/BSD-style) | Permissive OSI license. Retain upstream copyright notice. |

---

## 2. Related Stratum Platform Upstream Images (Context)

When `stratum-node` operates in `multi-org` or `unique-org` scenarios connected to Tier 1 (`stratum-core`) or Tier 2 (`stratum-org`) infrastructure:
- **`mongo:8.0`** *(optional central/org document persistence when `DB_CONNECTION=mongodb`)*: **SSPL v1** (Server Side Public License v1) — **`[LEGAL-REVIEW-REQUIRED — HIGH]`**: SSPL v1 Section 13 imposes broad copyleft source-release conditions when offering the software's functionality as a third-party hosted/managed service. Review with legal counsel before commercial SaaS or managed DBaaS offerings.
- **`nginx:1.28-alpine`** (`stratum-core/database`, `stratum-core/gateway` gatekeeper, `stratum-org`): **BSD-2-Clause**.
- **`jc21/nginx-proxy-manager:2.12.3`** (`stratum-core/gateway` `unique-org` profile): **MIT** (bundles OpenResty / Certbot components).
- **`cloudflare/cloudflared:2026.2.0`**: **Apache-2.0** (subject to Cloudflare Zero Trust Service Terms).

See the central `stratum-core` [THIRD-PARTY-NOTICES.md](../stratum-core/THIRD-PARTY-NOTICES.md) for the complete ecosystem matrix.

---

## 3. Nominative Trademark Fair Use Notice

All references to third-party trademarks (including **Node.js®**, **Valkey™**, **Redis®** [cited strictly in a nominative sense when documenting compatibility aliases such as `redis`, `REDIS_HOST`, `REDISCLI_AUTH`, migration queue-draining procedures, or RESP2/RESP3 wire-protocol compatibility for clients such as `ioredis` and `redis`], **PostgreSQL®**, **MongoDB®**, and **Docker®**) remain the exclusive property of their respective trademark owners and do not imply endorsement, sponsorship, or affiliation.
