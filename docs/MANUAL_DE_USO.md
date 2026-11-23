# Manual de Operación y Despliegue Paso a Paso — Stratum-Node
### Stratum Sovereign Multi-Tenant Architecture — v3.1.0

> **«Aislamiento por diseño, no por disciplina»**  
> *(“Isolation by design, not by discipline”)*  
>  
> *Stratum es una arquitectura de referencia y un conjunto de herramientas para operar organizaciones o aplicaciones aisladas sobre una infraestructura compartida mediante namespaces de red del kernel Linux y firewall `DOCKER-USER`. No constituye garantía de resultado.*

**Componente:** Carga de Trabajo Node.js 22 LTS (Tier 3)  
**Versión:** 3.1.0  
**Licencia:** Apache License, Version 2.0 (Apache-2.0)  
**Titularidad y Arquitectura:** Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group  
**Ingeniería de IA:** Google Antigravity AI · DeepSeek  
**Avisos de Terceros:** [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md)  
**Contacto y Soporte:** `contact@isora.com.co` | `security@isora.com.co` | [https://stratum.isora.com.co](https://stratum.isora.com.co) | [https://sandrapuerto.com](https://sandrapuerto.com)

---

## 📋 Tabla de Contenidos
1. [Introducción y Matriz de los 3 Modos](#1-introducción-y-matriz-de-los-3-modos)
2. [Requisitos Previos Indispensables](#2-requisitos-previos-indispensables)
3. [Paso 1: Configuración del Contrato 1:1 (`.env`)](#3-paso-1-configuración-del-contrato-11-env)
4. [Paso 2: Construcción y Despliegue por Modo](#4-paso-2-construcción-y-despliegue-por-modo)
5. [Paso 3: Publicación de Rutas L7 (`delegated` e `isolated`)](#5-paso-3-publicación-de-rutas-l7-delegated-e-isolated)
6. [Paso 4: Salida Opcional a Internet (`docker-compose.outbound.yml`)](#6-paso-4-salida-opcional-a-internet-docker-composeoutboundyml)
7. [Paso 5: Verificación de Salud, Endurecimiento y Valkey 8.1](#7-paso-5-verificación-de-salud-endurecimiento-y-valkey-81)
8. [Adaptación de Frameworks y Migración desde Redis](#8-adaptación-de-frameworks-y-migración-desde-redis)
9. [Modelo de Responsabilidad Compartida y Licencias](#9-modelo-de-responsabilidad-compartida-y-licencias)
10. [Resolución de Problemas Frecuentes (Troubleshooting)](#10-resolución-de-problemas-frecuentes-troubleshooting)

---

## 1. Introducción y Matriz de los 3 Modos

Incluso cuando se opera una única organización, `stratum-org` es la unidad universal de despliegue. `stratum-node` implementa una carga de trabajo Node.js 22 LTS endurecida (`node` UID `1000`, `read_only: true`, `tmpfs /tmp`, `cap_drop: [ALL]`, `pids_limit: 200`, `HEALTHCHECK ... || exit 1`) bajo **tres modos exclusivos** en Docker Compose (ningún servicio arranca sin `--profile`):

| Modo (`--profile`) | Servicio App | Persistencia y Caché | Redes Conectadas |
| :--- | :--- | :--- | :--- |
| **`delegated`** | `app-delegated` | BD central vía `stratum-database-nginx` + Valkey de `stratum-org` (`CACHE_USER`/`CACHE_PREFIX`) | Solo `tenant_network` (`stratum_${TENANT_ORG}_internal`) |
| **`isolated`** | `app-isolated` | `postgres:16-alpine` (`scram-sha-256`) + `valkey:8.1-alpine` propios con ACL por prefijo | `tenant_network` + `app_internal` (`internal: true`) |
| **`test`** | `app-test` | `postgres:16-alpine` + `valkey:8.1-alpine` locales con ACL por prefijo | `app_internal` + `test_local` (`127.0.0.1:${APP_LOCAL_PORT}:3000`) |

> **Regla «Zero Public Ports» (ADR-0007):** Ningún modo productivo publica puertos en `0.0.0.0` ni `::`. Únicamente `--profile test` enlaza `127.0.0.1:${APP_LOCAL_PORT:-3000}:${APP_PORT:-3000}` para pruebas locales y CI.

---

## 2. Requisitos Previos Indispensables

1. **Docker Engine >= 24.0 y Docker Compose >= v2.20** (`docker compose version`).
2. **Según el modo:**
   - **`delegated` / `isolated`:** `stratum-core` (`dmz/`, `database/`, `gateway/`) e isla `stratum-org` (`stratum-org` + `tunnel/`) desplegados para `TENANT_ORG` (y en `delegated`, credenciales provisionadas con `stratum db create <org> node -e postgres` y `stratum db create <org> node -e valkey`).
   - **`test`:** No requiere `stratum-core` ni `stratum-org`; crea su propia red privada `app_internal` (`internal: true`).

---

## 3. Paso 1: Configuración del Contrato 1:1 (`.env`)

```bash
cp .env.example .env && chmod 600 .env
nano .env
```

Variables clave del contrato uniforme:
- `APP_PROJECT=node`, `TENANT_ORG=acme`.
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE` (en `isolated` y `test`, Compose fuerza `DB_HOST=postgres`).
- `CACHE_HOST`, `CACHE_PORT`, `CACHE_USER`, `CACHE_PASSWORD`, `CACHE_PREFIX` (en `isolated` y `test`, Compose fuerza `CACHE_HOST=valkey` y crea tanto el usuario de aplicación como el usuario aislado `healthcheck` con `VALKEY_HEALTHCHECK_PASSWORD` distinto de `CACHE_PASSWORD`).
- Imágenes fijadas (cero `:latest`): `NODE_IMAGE_TAG=22-alpine`, `POSTGRES_VERSION=16-alpine`, `STRATUM_CACHE_VERSION=8.1-alpine`.

---

## 4. Paso 2: Construcción y Despliegue por Modo

```bash
# Modo 1: Delegated
docker compose --profile delegated up -d --build

# Modo 2: Isolated (Postgres 16 + Valkey 8.1 privados en app_internal)
docker compose --profile isolated up -d --build

# Modo 3: Test Local / CI (127.0.0.1:3000)
docker compose --profile test up -d --build
```

---

## 5. Paso 3: Publicación de Rutas L7 (`delegated` e `isolated`)

```bash
stratum route add acme node-api --domain api.acme.example.com --target stratum-app-acme-node-delegated:3000
```
*(En `isolated`, utilice `stratum-app-acme-node-isolated:3000` o el alias `app-${APP_PROJECT}:3000`.)*

---

## 6. Paso 4: Salida Opcional a Internet (`docker-compose.outbound.yml`)

```bash
docker compose -f docker-compose.yml -f docker-compose.outbound.yml --profile delegated up -d
```
> **Invariante estricto:** `docker-compose.outbound.yml` adjunta **únicamente** `app-delegated` o `app-isolated`. Los motores `postgres` y `valkey`, así como `app-test`, **nunca** se conectan a `stratum_outbound`.

---

## 7. Paso 5: Verificación de Salud, Endurecimiento y Valkey 8.1

```bash
# 1. Verificar endpoints de diagnóstico (`probeValkey` AUTH + PING en /ready)
docker compose --profile test exec app-test curl -fsS http://127.0.0.1:3000/health
docker compose --profile test exec app-test curl -fsS http://127.0.0.1:3000/ready

# 2. Verificar usuario no-root (UID 1000) y rootfs inmutable
docker compose --profile test exec app-test id -u

# 3. Verificar Valkey 8.1 ACL (default off, healthcheck -@all +ping, prefix ACL)
docker compose --profile test exec valkey sh -c 'REDISCLI_AUTH="$VALKEY_HEALTHCHECK_PASSWORD" valkey-cli --user healthcheck ping'
docker compose --profile test exec valkey sh -c 'REDISCLI_AUTH="$VALKEY_APP_PASSWORD" valkey-cli --user "$VALKEY_APP_USER" CONFIG GET maxmemory'

# 4. Verificar PostgreSQL 16 SCRAM-SHA-256
docker compose --profile test exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SHOW password_encryption;"'
```

---

## 8. Adaptación de Frameworks y Migración desde Redis

1. Coloque su código en `src/`. Si existe `src/package.json` con `"start"`, `Dockerfile` compila en `builder` y ejecuta `exec npm --prefix /app/src start`.
2. Lea `CACHE_USER`, `CACHE_PASSWORD` y `CACHE_PREFIX` (o sus alias nominativos `REDIS_USERNAME`, `REDIS_PASSWORD`, `REDIS_PREFIX`). Drene siempre todas las colas antes de migrar de Redis heredado a Valkey 8.1.

---

## 9. Modelo de Responsabilidad Compartida y Licencias

- **Responsabilidad de Stratum:** Aislamiento entre organizaciones mediante namespaces de red Linux, `DOCKER-USER`, `read_only: true`, ACLs por prefijo en Valkey 8.1 y SCRAM-SHA-256 en PostgreSQL 16.
- **Responsabilidad del Operador:** En `delegated`, las apps de la misma organización comparten `stratum_${TENANT_ORG}_internal`. Use credenciales por servicio (`<org>_<servicio>`) o el modo **`isolated`** para cargas críticas. Consulte [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).

---

## 10. Resolución de Problemas Frecuentes (Troubleshooting)

| Síntoma | Causa Probable | Solución |
| :--- | :--- | :--- |
| `network stratum_acme_internal declared as external, but could not be found` | Falta desplegar la isla `stratum-org` | Despliegue `stratum-org` primero, o use `--profile test` |
| `/ready` reporta `cache.status = UNREACHABLE` | `CACHE_USER`, `CACHE_PASSWORD` o `CACHE_HOST` incorrectos | Verifique el usuario ACL en `stratum-org` Valkey o variables `CACHE_*` en `.env` |
| Error `EROFS: read-only file system` | Escritura fuera de `/tmp` | Escriba archivos temporales en `/tmp` (`nosuid,nodev,noexec`) |
