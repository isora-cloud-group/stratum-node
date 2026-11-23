/**
 * ============================================================================
 * STRATUM-NODE — Minimal Diagnostic & Health HTTP Server (Zero Dependencies)
 * Repository: stratum-node
 * Architect & Copyright: Sandra Gabriela Puerto Torres (SGPT) / Isora Cloud Group
 * License: Apache License, Version 2.0 (Apache-2.0)
 * ============================================================================
 * Provides out-of-the-box `/`, `/health`, `/ready`, and `/up` endpoints using
 * strictly Node.js core modules (`node:http`, `node:net`) so smoke tests and
 * container healthchecks operate without `npm install` or external packages.
 */

'use strict';

const http = require('node:http');
const net = require('node:net');

/**
 * Reads runtime configuration from Stratum's uniform environment contract
 * while preserving backward-compatible fallback variable names.
 */
function getConfig(env = process.env) {
  const tenant = env.TENANT_ORG || 'acme';
  const project = env.APP_PROJECT || 'node';
  const dbName = env.DB_NAME || env.DB_DATABASE || `${tenant}_${project}`;
  const dbUser = env.DB_USER || env.DB_USERNAME || `${tenant}_${project}`;
  const cacheHost = env.CACHE_HOST || env.REDIS_HOST || 'valkey';
  const cachePort = Number.parseInt(env.CACHE_PORT || env.REDIS_PORT || '6379', 10) || 6379;
  const cacheUser = env.CACHE_USER || env.REDIS_USERNAME || `${tenant}_${project}`;
  const cachePrefix = env.CACHE_PREFIX || env.REDIS_PREFIX || `${tenant}_${project}:`;
  const cachePassword = env.CACHE_PASSWORD || env.REDIS_PASSWORD || '';
  const dbPort = Number.parseInt(env.DB_PORT || '5432', 10) || 5432;
  const port = Number.parseInt(env.PORT || env.APP_PORT || '3000', 10) || 3000;

  return {
    port,
    host: env.HOST || '0.0.0.0',
    environment: env.NODE_ENV || 'production',
    tenant,
    project,
    persistence: {
      connection: env.DB_CONNECTION || 'pgsql',
      host: env.DB_HOST || 'stratum-database-nginx',
      port: dbPort,
      database: dbName,
      user: dbUser,
      sslmode: env.DB_SSLMODE || 'prefer',
      configured: Boolean(env.DB_PASSWORD),
    },
    cache: {
      engine: 'valkey',
      host: cacheHost,
      port: cachePort,
      user: cacheUser,
      prefix: cachePrefix,
      password: cachePassword,
      configured: Boolean(cachePassword),
    },
  };
}

/**
 * Performs a non-blocking TCP socket reachability probe with bounded timeout.
 */
function probeTcp(host, port, timeoutMs = 400) {
  return new Promise((resolve) => {
    if (!host || !port) {
      resolve('STANDBY');
      return;
    }

    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (state) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(state);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => finish('CONNECTED'));
    socket.on('timeout', () => finish('UNREACHABLE'));
    socket.on('error', () => finish('UNREACHABLE'));
  });
}

function encodeRespArray(args) {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    const str = String(arg);
    parts.push(`$${Buffer.byteLength(str)}\r\n${str}\r\n`);
  }
  return parts.join('');
}

/**
 * Verifies Valkey ACL AUTH (username + password) and PING over raw RESP2.
 */
function probeValkey(host, port, user, password, timeoutMs = 600) {
  return new Promise((resolve) => {
    if (!host || !port || !password) {
      resolve('STANDBY');
      return;
    }

    const socket = net.createConnection({ host, port });
    let settled = false;
    let buf = '';

    const finish = (state) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(state);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => {
      const authArgs = user ? ['AUTH', user, password] : ['AUTH', password];
      socket.write(encodeRespArray(authArgs) + encodeRespArray(['PING']));
    });
    socket.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      if (buf.startsWith('-')) {
        finish('UNREACHABLE');
        return;
      }
      const lines = buf.split('\r\n');
      if (lines.length >= 3) {
        if (lines[0].startsWith('+OK') && lines[1].startsWith('+PONG')) {
          finish('CONNECTED');
        } else {
          finish('UNREACHABLE');
        }
      }
    });
    socket.on('timeout', () => finish('UNREACHABLE'));
    socket.on('error', () => finish('UNREACHABLE'));
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

/**
 * Builds the HTTP server instance (exported for zero-dependency unit testing).
 */
function createAppServer(env = process.env) {
  return http.createServer(async (req, res) => {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    const cfg = getConfig(env);
    const timestamp = new Date().toISOString();

    if (pathname === '/health' || pathname === '/up') {
      sendJson(res, 200, {
        status: 'UP',
        service: 'stratum-node',
        tenant: cfg.tenant,
        project: cfg.project,
        environment: cfg.environment,
        runtime: `node ${process.version}`,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp,
        persistence: {
          connection: cfg.persistence.connection,
          host: cfg.persistence.host,
          port: cfg.persistence.port,
          database: cfg.persistence.database,
          user: cfg.persistence.user,
          configured: cfg.persistence.configured,
        },
        cache: {
          engine: cfg.cache.engine,
          host: cfg.cache.host,
          port: cfg.cache.port,
          user: cfg.cache.user,
          prefix: cfg.cache.prefix,
          configured: cfg.cache.configured,
        },
      });
      return;
    }

    if (pathname === '/ready') {
      const [dbReachability, cacheReachability] = await Promise.all([
        cfg.persistence.configured
          ? probeTcp(cfg.persistence.host, cfg.persistence.port)
          : Promise.resolve('STANDBY'),
        cfg.cache.configured
          ? probeValkey(cfg.cache.host, cfg.cache.port, cfg.cache.user, cfg.cache.password)
          : Promise.resolve('STANDBY'),
      ]);

      sendJson(res, 200, {
        status: 'READY',
        service: 'stratum-node',
        tenant: cfg.tenant,
        project: cfg.project,
        timestamp,
        components: {
          database: {
            status: dbReachability,
            host: cfg.persistence.host,
            port: cfg.persistence.port,
            database: cfg.persistence.database,
          },
          cache: {
            status: cacheReachability,
            engine: cfg.cache.engine,
            host: cfg.cache.host,
            port: cfg.cache.port,
            user: cfg.cache.user,
            prefix: cfg.cache.prefix,
          },
        },
      });
      return;
    }

    if (pathname === '/') {
      sendJson(res, 200, {
        service: 'stratum-node',
        workload: 'node-app',
        pattern: 'Stratum Sovereign Consumer (Tier 3)',
        revision: '3.1.0',
        status: 'OPERATIONAL',
        tenant: cfg.tenant,
        project: cfg.project,
        environment: cfg.environment,
        timestamp,
        endpoints: ['/', '/health', '/ready', '/up'],
        persistence: {
          connection: cfg.persistence.connection,
          host: cfg.persistence.host,
          port: cfg.persistence.port,
          database: cfg.persistence.database,
          user: cfg.persistence.user,
        },
        cache: {
          engine: cfg.cache.engine,
          host: cfg.cache.host,
          port: cfg.cache.port,
          user: cfg.cache.user,
          prefix: cfg.cache.prefix,
        },
      });
      return;
    }

    sendJson(res, 404, {
      error: 'Not Found',
      path: pathname,
      timestamp,
    });
  });
}

if (require.main === module) {
  const cfg = getConfig(process.env);
  const server = createAppServer(process.env);

  server.listen(cfg.port, cfg.host, () => {
    console.log(
      `[Stratum-Node] Listening on http://${cfg.host}:${cfg.port} (tenant=${cfg.tenant}, project=${cfg.project}, db=${cfg.persistence.host}:${cfg.persistence.port}/${cfg.persistence.database}, cache=${cfg.cache.host}:${cfg.cache.port})`
    );
  });

  const shutdown = (signal) => {
    console.log(`[Stratum-Node] Received ${signal}, closing HTTP server cleanly...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = {
  createAppServer,
  getConfig,
  probeTcp,
  probeValkey,
};
