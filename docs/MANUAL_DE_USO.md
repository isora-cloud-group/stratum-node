# Manual de Operación y Despliegue Paso a Paso — Stratum-Node
### Stratum Sovereign Multi-Tenant Architecture — Isolation-by-Design Tooling Suite

> **«Aislamiento por diseño, no por disciplina»**  
> *(“Isolation by design, not by discipline”)*  
>  
> *Stratum es una arquitectura de referencia y un conjunto de herramientas para operar múltiples organizaciones (inquilinos) sobre una misma infraestructura, con aislamiento mediante namespaces de red del kernel Linux y firewall `DOCKER-USER`. Está diseñada para reducir la dependencia de la disciplina operativa en el aislamiento entre inquilinos, y no constituye garantía de resultado.*

**Componente:** Carga de Trabajo Node.js 22 LTS (Tier 3)  
**Versión:** 3.0.0  
**Licencia:** Apache License, Version 2.0 (Apache-2.0)  
**Titularidad y Arquitectura:** Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group  
**Ingeniería de IA:** Google Antigravity AI · DeepSeek  
**Avisos de Terceros:** [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md)  
**Contacto y Soporte:** `contact@isora.com.co` | `security@isora.com.co` | [https://stratum.isora.com.co](https://stratum.isora.com.co) | [https://sandrapuerto.com](https://sandrapuerto.com)

---

## 📋 Tabla de Contenidos
1. [Introducción y Matriz de los 5 Escenarios](#1-introducción-y-matriz-de-los-5-escenarios)
2. [Requisitos Previos Indispensables](#2-requisitos-previos-indispensables)
3. [Paso 1: Configuración del Contrato Uniforme (.env)](#3-paso-1-configuración-del-contrato-uniforme-env)
4. [Paso 2: Construcción y Despliegue por Perfil](#4-paso-2-construcción-y-despliegue-por-perfil)
5. [Paso 3: Publicación de Rutas L7 (`multi-org` y `unique-org`)](#5-paso-3-publicación-de-rutas-l7-multi-org-y-unique-org)
6. [Paso 4: Salida Opcional a Internet (`docker-compose.outbound.yml`)](#6-paso-4-salida-opcional-a-internet-docker-composeoutboundyml)
7. [Paso 5: Verificación de Salud, Endurecimiento y Valkey 8.1](#7-paso-5-verificación-de-salud-endurecimiento-y-valkey-81)
8. [Adaptación de Frameworks y Migración desde Redis](#8-adaptación-de-frameworks-y-migración-desde-redis)
9. [Modelo de Responsabilidad Compartida y Licencias](#9-modelo-de-responsabilidad-compartida-y-licencias)
10. [Resolución de Problemas Frecuentes (Troubleshooting)](#10-resolución-de-problemas-frecuentes-troubleshooting)

---

## 1. Introducción y Matriz de los 5 Escenarios

`stratum-node` implementa una carga de trabajo Node.js 22 LTS endurecida (`node` UID `1000`, `read_only: true`, `tmpfs /tmp`, `cap_drop: [ALL]`, `pids_limit: 200`, `HEALTHCHECK ... || exit 1`) bajo **cinco perfiles explícitos** en Docker Compose (ningún servicio arranca sin `--profile`):

| Escenario (`--profile`) | Servicio App | Persistencia y Caché | Redes Conectadas |
| :--- | :--- | :--- | :--- |
| **`multi-org`** | `app-multi-org` | BD central vía `stratum-database-nginx` + Valkey de `stratum-org` | Solo `tenant_network` (`stratum_${TENANT_ORG}_internal`) |
| **`multi-org-dedicated`** | `app-multi-org-dedicated` | `postgres:16-alpine` (`scram-sha-256`) + `valkey:8.1-alpine` propios | `tenant_network` + `app_internal` (`internal: true`) |
| **`unique-org`** | `app-unique-org` | BD central vía `stratum-apps-gatekeeper` (`stratum-database-nginx`); `CACHE_PASSWORD` opcional | Solo `stratum_applications` (alias `app-${APP_PROJECT:-node}`) |
| **`unique-org-dedicated`** | `app-unique-org-dedicated` | `postgres:16-alpine` + `valkey:8.1-alpine` propios | `stratum_applications` (alias `app-${APP_PROJECT:-node}`) + `app_internal` |
| **`standalone`** | `app-standalone` | `postgres:16-alpine` + `valkey:8.1-alpine` locales | Solo `app_internal` + `127.0.0.1:${APP_LOCAL_PORT}:3000` |

> **Regla «Zero Public Ports» (ADR-0007):** Ningún perfil productivo publica puertos en `0.0.0.0` ni `::`. Únicamente `--profile standalone` enlaza `127.0.0.1:${APP_LOCAL_PORT:-3000}:${APP_PORT:-3000}` para pruebas locales.

---

## 2. Requisitos Previos Indispensables

1. **Docker Engine >= 24.0 y Docker Compose >= v2.20** (`docker compose version`).
2. **Según el escenario:**
   - **`multi-org` / `multi-org-dedicated`:** `stratum-core` activo (`init-core-networks.sh`, `stratum-firewall.sh apply`, `dmz/`, `database/`) e isla `stratum-org` desplegada (`stratum org create <org>` / `stratum db create <org> node --engine postgres`).
   - **`unique-org` / `unique-org-dedicated`:** `stratum-core/gateway` activo con `--profile unique-org` (red `stratum_applications` y portero `stratum-apps-gatekeeper`).
   - **`standalone`:** No requiere `stratum-core` ni `stratum-org`; crea su propia red privada `app_internal` (`internal: true`).

---

## 3. Paso 1: Configuración del Contrato Uniforme (`.env`)

```bash
cp .env.example .env && chmod 600 .env
nano .env
```

Variables clave del contrato uniforme:
- `APP_PROJECT=node`: genera el alias DNS `app-${APP_PROJECT}` en `stratum_applications` (`unique-org*`) y el nombre de red privada `stratum_${APP_PROJECT}_internal`.
- `TENANT_ORG=acme`: obligatorio en `multi-org*` (minúsculas `[a-z0-9-]`), opcional en `unique-org*` / `standalone`.
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE`: credenciales de PostgreSQL o MongoDB (en `*-dedicated` y `standalone`, Compose fuerza automáticamente `DB_HOST=postgres`).
- `CACHE_HOST`, `CACHE_PORT`, `CACHE_PASSWORD`: credenciales de Valkey 8.1 (en `*-dedicated` y `standalone`, Compose fuerza `CACHE_HOST=valkey`; en `unique-org`, `CACHE_PASSWORD` es opcional).
- Imágenes fijadas (cero `:latest`): `NODE_IMAGE_TAG=22-alpine`, `POSTGRES_IMAGE=postgres`, `POSTGRES_VERSION=16-alpine`, `STRATUM_CACHE_IMAGE=valkey/valkey`, `STRATUM_CACHE_VERSION=8.1-alpine`.

---

## 4. Paso 2: Construcción y Despliegue por Perfil

```bash
# Validar configuración sin levantar contenedores
docker compose --env-file .env --profile standalone config --quiet

# A) Multi-Org Estándar
docker compose --profile multi-org up -d --build

# B) Multi-Org Dedicado (Postgres 16 + Valkey 8.1 privados en app_internal)
docker compose --profile multi-org-dedicated up -d --build

# C) Unique-Org Estándar
docker compose --profile unique-org up -d --build

# D) Unique-Org Dedicado
docker compose --profile unique-org-dedicated up -d --build

# E) Standalone Local (127.0.0.1:3000)
docker compose --profile standalone up -d --build
```

---

## 5. Paso 3: Publicación de Rutas L7 (`multi-org` y `unique-org`)

### En `multi-org` / `multi-org-dedicated`
```bash
stratum route add acme node-api stratum-app-acme-node:3000 --domain api.acme.example.com
```
*(En `multi-org-dedicated`, el contenedor web conserva el alias `app-${APP_PROJECT}` y nombre `stratum-app-${TENANT_ORG}-${APP_PROJECT}-dedicated` en `tenant_network`.)*

### En `unique-org` / `unique-org-dedicated`
En **Nginx Proxy Manager** (`stratum-core/gateway`), apunte el Proxy Host hacia `stratum-apps-gatekeeper:8080` e incluya en **Custom Nginx Configuration**:
```nginx
proxy_set_header X-Stratum-Upstream "app-node";
proxy_set_header X-Stratum-Port "3000";
```
*(El valor debe coincidir con `app-${APP_PROJECT}`.)*

---

## 6. Paso 4: Salida Opcional a Internet (`docker-compose.outbound.yml`)

Por defecto las redes `tenant_network`, `stratum_applications` y `app_internal` son `internal: true` (cero salida a internet). Si la aplicación web necesita consumir APIs externas o SMTP autorizado mediante `stratum_outbound` (`enable_icc=false` + firewall `DOCKER-USER` de `stratum-core`):

```bash
docker compose -f docker-compose.yml -f docker-compose.outbound.yml --profile unique-org up -d
```

> **Invariante estricto:** `docker-compose.outbound.yml` adjunta **únicamente** el servicio web no-standalone (`app-multi-org`, `app-multi-org-dedicated`, `app-unique-org`, `app-unique-org-dedicated`). Los motores `postgres` y `valkey`, así como `app-standalone`, **nunca** se conectan a `stratum_outbound`.

---

## 7. Paso 5: Verificación de Salud, Endurecimiento y Valkey 8.1

```bash
# 1. Verificar endpoints de diagnóstico (cero dependencias externas en src/index.js)
docker compose --profile standalone exec app-standalone curl -fsS http://127.0.0.1:3000/health
docker compose --profile standalone exec app-standalone curl -fsS http://127.0.0.1:3000/ready

# 2. Verificar usuario no-root (UID 1000) y rootfs inmutable (debe fallar con Read-only file system)
docker compose --profile standalone exec app-standalone id -u
docker compose --profile standalone exec app-standalone touch /app/test-ro

# 3. Verificar Valkey 8.1 ACL (PING exitoso; CONFIG denegado con NOPERM)
docker compose --profile standalone exec valkey sh -c 'REDISCLI_AUTH="$VALKEY_PASSWORD" valkey-cli ping'
docker compose --profile standalone exec valkey sh -c 'REDISCLI_AUTH="$VALKEY_PASSWORD" valkey-cli CONFIG GET maxmemory'

# 4. Verificar PostgreSQL 16 SCRAM-SHA-256
docker compose --profile standalone exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SHOW password_encryption;"'
```

---

## 8. Adaptación de Frameworks y Migración desde Redis

1. **Frameworks propios (Express / Fastify / NestJS / Next.js):** Coloque su código en `src/`. Si existe `src/package.json` con script `"start"`, el contenedor instala dependencias de producción en el *stage* `builder` (`--ignore-scripts`) y ejecuta `exec npm --prefix /app/src start` bajo `/sbin/tini`.
2. **Lectura de variables:** Se recomienda consumir el contrato uniforme (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `CACHE_HOST`, `CACHE_PORT`, `CACHE_PASSWORD`). Para aplicaciones existentes, Compose también exporta `DB_DATABASE`, `DB_USERNAME`, `REDIS_HOST`, `REDIS_PORT` y `REDIS_PASSWORD`.

> [!CAUTION]
> **Drenaje obligatorio de colas antes de migrar de Redis a Valkey 8.1:**  
> Dado que Valkey se ejecuta sin persistencia en disco (`--save "" --appendonly no`), drene completamente todas las colas y sesiones activas antes de detener un contenedor heredado de Redis e iniciar Valkey 8.1. Toda mención residual a `redis` / `REDIS_*` se usa exclusivamente de forma nominativa para compatibilidad de protocolo RESP2/RESP3 (ver [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md)).

---

## 9. Modelo de Responsabilidad Compartida y Licencias

- **Responsabilidad de Stratum:** Aislamiento entre organizaciones mediante namespaces de red del kernel Linux, reglas `DOCKER-USER`, endurecimiento `read_only: true` + `cap_drop: [ALL]`, ACLs en Valkey 8.1 y SCRAM-SHA-256 en PostgreSQL 16.
- **Responsabilidad del Operador:** En perfiles estándar (`multi-org` / `unique-org`), las apps comparten `stratum_${TENANT_ORG}_internal` o `stratum_applications`. Use credenciales mínimas por servicio (`<org>_<servicio>`) y el perfil `*-dedicated` para cargas críticas. Revise [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md) si opera despliegues comerciales gestionados (en especial si conecta a MongoDB `SSPL v1`).

---

## 10. Resolución de Problemas Frecuentes (Troubleshooting)

| Síntoma | Causa Probable | Solución |
| :--- | :--- | :--- |
| `network stratum_acme_internal declared as external, but could not be found` | Falta desplegar la isla `stratum-org` o perfil incorrecto | Despliegue `stratum-org` primero, o use `--profile standalone` para pruebas locales sin infraestructura |
| `valkey` falla al iniciar con `CACHE_PASSWORD must be set` | `CACHE_PASSWORD` vacío en `.env` al usar `*-dedicated` / `standalone` | Defina `CACHE_PASSWORD` en `.env` (solo en `unique-org` estándar es opcional) |
| Error `EROFS: read-only file system` en app custom | La app intenta escribir fuera de `/tmp` | Escriba archivos temporales/cachés en `/tmp` (único `tmpfs` escribible con `noexec,nosuid,nodev`) |
| `HEALTHCHECK` marca `unhealthy` | El servidor no responde 2xx en `/health` ni `/` en puerto `APP_PORT` | Verifique logs (`docker compose logs app-standalone`) y que la app escuche en `0.0.0.0:${PORT}` |
