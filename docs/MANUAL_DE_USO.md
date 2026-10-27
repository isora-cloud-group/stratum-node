# Manual de Operación y Despliegue Paso a Paso — Stratum-Node
### Stratum Sovereign Multi-Tenant Architecture — Isolation-by-Design Tooling Suite

> **«Aislamiento por diseño, no por disciplina»**  
> *(“Isolation by design, not by discipline”)*
>
> *Stratum es una arquitectura de referencia y un conjunto de herramientas para operar múltiples organizaciones (inquilinos) sobre una misma infraestructura, con aislamiento de red por organización y un plano de control administrativo en línea de comandos. Está diseñada para reducir la dependencia de la disciplina operativa en el aislamiento entre inquilinos, y no constituye garantía de resultado.*

**Componente:** Carga de Trabajo de Aplicación Web y APIs (Node.js 20/22+ LTS — Tier 3)  
**Versión:** 1.0.0  
**Licencia:** Apache License, Version 2.0 (Apache-2.0)  
**Titularidad:** Sandra Gabriela Puerto Torres / Isora Cloud Group  
**Contacto y Soporte:** `contact@isora.com.co` | [https://sandrapuerto.com](https://sandrapuerto.com)

---

## 📋 Tabla de Contenidos
1. [Introducción y Rol en la Arquitectura](#1-introducción-y-rol-en-la-arquitectura)
2. [Requisitos Previos Indispensables](#2-requisitos-previos-indispensables)
3. [Paso 1: Aprovisionamiento de Base de Datos con Stratum-CLI](#3-paso-1-aprovisionamiento-de-base-de-datos-con-stratum-cli)
4. [Paso 2: Configuración del Archivo .env](#4-paso-2-configuración-del-archivo-env)
5. [Paso 3: Construcción y Despliegue](#5-paso-3-construcción-y-despliegue)
6. [Paso 4: Publicación de la Ruta L7 en la Isla Organizacional](#6-paso-4-publicación-de-la-ruta-l7-en-la-isla-organizacional)
7. [Paso 5: Verificación de Salud y Endpoints](#7-paso-5-verificación-de-salud-y-endpoints)
8. [Adaptación a Otros Frameworks (Express / Fastify / NestJS / Next.js)](#8-adaptación-a-otros-frameworks-express--fastify--nestjs--nextjs)
9. [Resolución de Problemas Frecuentes (Troubleshooting)](#9-resolución-de-problemas-frecuentes-troubleshooting)

---

## 1. Introducción y Rol en la Arquitectura

`stratum-node` implementa el patrón de **Carga de Trabajo Consumidora (Tier 3)** optimizada para aplicaciones y APIs en Node.js (JavaScript / TypeScript).

```
                  [stratum-org Router (Nginx L7)]
                                 │
  ┌──────────────────────────────┴─────────────────────────────┐
  │ Red Interna: stratum_<org>_internal                        │
  │                                                            │
  │  ┌──────────────────────────┐    ┌──────────────────────┐  │
  │  │ stratum-app-<org>-node   │    │ Redis Soberano       │  │
  │  │ (Node.js 22 + Tini)      │◄──►│ (Sesiones / PubSub)  │  │
  │  └─────────────┬────────────┘    └──────────────────────┘  │
  │                │                                           │
  │                ▼ Conecta a: stratum-database-nginx:5432    │
  │  [Enrutado vía Split-Horizon hacia Base de Datos en DMZ]   │
  └────────────────────────────────────────────────────────────┘
```

---

## 2. Requisitos Previos Indispensables

1. **Stratum-Core Activo:** Capa de datos y DMZ iniciadas.
2. **Isla Organizacional Desplegada:** Red privada `stratum_${TENANT_ORG}_internal` activa.
3. **Stratum-CLI Disponible:** Para aprovisionar credenciales deterministas.

---

## 3. Paso 1: Aprovisionamiento de Base de Datos con Stratum-CLI

```bash
stratum db create <TENANT_ORG> node-api --engine postgres
```

---

## 4. Paso 2: Configuración del Archivo .env

```bash
cp .env.example .env
nano .env
```

Ajuste `TENANT_ORG`, `DB_PASSWORD` y `REDIS_PASSWORD` con las credenciales generadas.

---

## 5. Paso 3: Construcción y Despliegue

### Modo A: Producción Soberana en Stratum (Recomendado)
En producción, Node.js se conecta automáticamente al Redis soberano provisto por `stratum-org`:

```bash
docker compose up -d --build
```

*(Si utiliza una imagen pre-compilada desde un registro CI/CD, defina `NODE_IMAGE=ghcr.io/org/app:v1` en su `.env` y ejecute `docker compose up -d` sin `--build`).*

### Modo B: Staging / Pruebas Locales Autónomas (`--profile standalone`)
Si desea probar el servicio en su máquina local sin la isla `stratum-org`:
1. Descomente la sección `ports:` en `docker-compose.yml` (`- "3000:3000"`).
2. Ejecute con el perfil `standalone` (levanta un Redis local exclusivo):
```bash
docker compose --profile standalone up -d --build
```

---

## 6. Paso 4: Publicación de la Ruta L7 en la Isla Organizacional

```bash
stratum route add <TENANT_ORG> node-api stratum-app-<TENANT_ORG>-node:3000 --domain api.<TENANT_ORG>.example.com
```

---

## 7. Paso 5: Verificación de Salud y Endpoints

```bash
# Probar endpoint interno de salud
docker compose exec app curl -s http://127.0.0.1:3000/health
# Salida esperada: {"status":"UP","tenant":"<TENANT_ORG>", ...}
```

---

## 8. Adaptación a Otros Frameworks (Express / Fastify / NestJS / Next.js)

Para utilizar su propio framework en lugar del servidor de referencia:
1. Reemplace el directorio `src/` con su código fuente.
2. Actualice `package.json` con sus dependencias y comando `npm run build` si usa TypeScript.
3. El contenedor ejecutará automáticamente `node src/server.js` o el `main` definido en `package.json`.

---

## 9. Resolución de Problemas Frecuentes (Troubleshooting)

### Error: `ECONNREFUSED` al conectar a la base de datos
* **Solución:** Asegúrese de que el hostname sea `stratum-database-nginx` y que la isla `stratum-org` tenga activo el proxy L4.
