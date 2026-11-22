# Security Policy

**Repository:** `stratum-node`  
**Security Operations:** security@isora.com.co  
**General Contact:** contact@isora.com.co  
**Revision:** 3.0.0  
**Status:** Production  

---

## 1. Supported Versions

Security updates are provided for the following active revisions:

| Component | Supported Revision | Status |
|---|---|---|
| `node-workload` | 3.0.x | :white_check_mark: Active / Supported |
| Platform Baseline | 3.0.x | :white_check_mark: Supported |
| Older releases | < 2.0 | :x: Unsupported |

---

## 2. Reporting a Vulnerability

**Do not report security vulnerabilities through public GitHub issues, discussions, or any other public channel.**

To report a vulnerability, send an email to:

> **security@isora.com.co**

Include the following information in the report:

1. **Type of vulnerability:** (e.g., container escape, rootfs/tmpfs bypass, cross-network leakage, port exposure on `0.0.0.0`, credential leakage, Valkey ACL bypass).
2. **Affected component:** Specify `Dockerfile`, `docker-compose.yml`, `docker-compose.outbound.yml`, `src/index.js`, `postgres`, or `valkey`.
3. **Affected revision:** Declare the revision number (e.g., 3.0.0).
4. **Description:** Precise description of the vulnerability.
5. **Reproduction steps:** Minimal, reproducible sequence of actions.
6. **Impact assessment:** Evaluation of potential workload or multi-tenant compromise.

---

## 3. Response Timeline

| Stage | Target |
|---|---|
| Acknowledgment of receipt | Within 48 hours |
| Initial assessment and severity classification | Within 7 days |
| Remediation for critical issues | As soon as feasible |
| Remediation for high severity | Within 30 days |
| Remediation for medium severity | Within 90 days |
| Public disclosure | Coordinated with reporter post-release |

---

## 4. Disclosure Process

1. **Report received:** Reporter receives acknowledgment.
2. **Triage:** Issue reproduced and classified.
3. **Remediation:** Patch validated in isolated CI and staging environments.
4. **Release:** Fix published as new component revision.
5. **Advisory:** Coordinated public advisory issued.

---

## 5. Scope

### 5.1 In scope

- Container hardening regressions (`read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, non-root `node` UID `1000`, `pids_limit`, `HEALTHCHECK` exit behavior).
- Unprofiled services bypassing explicit Compose profile gating (`multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`, `standalone`).
- Network confinement leaks where `postgres` or `valkey` attaches outside `app_internal` (`internal: true`), or `docker-compose.outbound.yml` attaches non-web engines or `standalone` to `stratum_outbound`.
- Weaknesses in dedicated Valkey 8.1 `--aclfile` restrictions (`ACL`, `CONFIG`, `MODULE`, `DEBUG`, `SHUTDOWN`, `SAVE`, `BGSAVE`, `BGREWRITEAOF`, `REPLICAOF`, `SLAVEOF`), PostgreSQL `scram-sha-256`, or secret leakage via container args or `/health` endpoints.
- Any port bindings on `0.0.0.0`, `::`, or outside `127.0.0.1` in `standalone`.

### 5.2 Out of scope

- Vulnerabilities in upstream container images (`node`, `valkey/valkey`, `postgres`, `alpine`; note nominative compatibility references to **Redis®**). Report these upstream.
- Vulnerabilities in custom application code or third-party `npm` dependencies placed into `src/` by the deploying operator.
- Intra-network lateral movement between workloads sharing `stratum_${TENANT_ORG}_internal` (`multi-org`) or `stratum_applications` (`unique-org`) when the operator selects standard non-dedicated profiles (governed by Shared Responsibility — see `README.md`).
- Intentional loopback-only exposure (`127.0.0.1:${APP_LOCAL_PORT}:${APP_PORT}`) when running `--profile standalone` locally.
- Denial-of-service requiring physical or root access to the host.

---

## 6. Safe Harbor

Security research conducted in good faith against deployments of `stratum-node` is considered authorized. The maintainer will not pursue legal action against researchers adhering to standard responsible disclosure guidelines.

---

## 7. Security Hardening Controls for Operators

1. **Zero Public Ports:** Production profiles (`multi-org`, `multi-org-dedicated`, `unique-org`, `unique-org-dedicated`) publish zero host ports; `0.0.0.0` and `::` are strictly prohibited. Only `--profile standalone` binds `127.0.0.1:${APP_LOCAL_PORT}:${APP_PORT}` locally (ADR-0007).
2. **Linux Kernel Network Namespaces & `DOCKER-USER`:** All internal bridges (`app_internal`, `tenant_network`, `stratum_applications`) run with `internal: true` and `enable_ipv6: false`. Optional internet egress via `docker-compose.outbound.yml` attaches only the web service to `stratum_outbound` (`enable_icc=false` + `DOCKER-USER` filtering in `stratum-core`).
3. **Immutable Root Filesystem & Minimal Capabilities:** Node application containers execute as non-root `node` (`UID 1000`), `read_only: true`, volatile `tmpfs /tmp` (`nosuid,nodev,noexec`), `cap_drop: [ALL]`, `no-new-privileges:true`, and `pids_limit: 200`.
4. **Valkey 8.1 ACLs & PostgreSQL SCRAM-SHA-256:** Dedicated `valkey` runs as `999:1000` with `/tmp/users.acl` (`0600`) and `REDISCLI_AUTH` healthcheck; dedicated `postgres` enforces `password_encryption=scram-sha-256` and `read_only: true`.
5. **Pinned Versioning & Supply Chain Hygiene:** Zero `:latest` tags; image versions/digests managed via Renovate and audited via Actionlint, Hadolint, Gitleaks, and Trivy. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

---

## 8. Document Control

| Field | Value |
|---|---|
| Repository | `stratum-node` |
| Maintainer | Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group (security@isora.com.co) |
| Revision | 3.0.0 |
| Status | Production |
| Classification | Public Security Policy |
