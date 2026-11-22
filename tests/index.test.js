'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAppServer, getConfig } = require('../src/index.js');

function startTestServer(envOverrides = {}) {
  return new Promise((resolve) => {
    const server = createAppServer({
      TENANT_ORG: 'acme',
      APP_PROJECT: 'node',
      DB_HOST: 'postgres',
      DB_PORT: '5432',
      DB_NAME: 'acme_node',
      DB_USER: 'acme_node',
      DB_PASSWORD: 'secret-not-leaked',
      CACHE_HOST: 'valkey',
      CACHE_PORT: '6379',
      CACHE_PASSWORD: 'cache-secret-not-leaked',
      ...envOverrides,
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('getConfig supports uniform and legacy DB/CACHE environment variables', () => {
  const uniform = getConfig({
    TENANT_ORG: 'isora',
    APP_PROJECT: 'api',
    DB_NAME: 'isora_api',
    DB_USER: 'isora_api_user',
    CACHE_HOST: 'valkey',
  });
  assert.equal(uniform.persistence.database, 'isora_api');
  assert.equal(uniform.persistence.user, 'isora_api_user');
  assert.equal(uniform.cache.host, 'valkey');

  const legacy = getConfig({
    TENANT_ORG: 'isora',
    APP_PROJECT: 'api',
    DB_DATABASE: 'legacy_db',
    DB_USERNAME: 'legacy_user',
    REDIS_HOST: 'redis',
  });
  assert.equal(legacy.persistence.database, 'legacy_db');
  assert.equal(legacy.persistence.user, 'legacy_user');
  assert.equal(legacy.cache.host, 'redis');
});

test('GET /health returns 200 JSON without leaking secrets', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const bodyText = await res.text();
    assert.ok(!bodyText.includes('secret-not-leaked'));
    assert.ok(!bodyText.includes('cache-secret-not-leaked'));

    const data = JSON.parse(bodyText);
    assert.equal(data.status, 'UP');
    assert.equal(data.tenant, 'acme');
    assert.equal(data.project, 'node');
    assert.equal(data.persistence.database, 'acme_node');
    assert.equal(data.persistence.user, 'acme_node');
    assert.equal(data.cache.host, 'valkey');
    assert.equal(data.cache.engine, 'valkey');
  } finally {
    server.close();
  }
});

test('GET / returns operational discovery payload and unknown routes return 404', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.equal(rootJson.service, 'stratum-node');
    assert.equal(rootJson.status, 'OPERATIONAL');
    assert.equal(rootJson.revision, '3.0.0');

    const missRes = await fetch(`${baseUrl}/nonexistent`);
    assert.equal(missRes.status, 404);
  } finally {
    server.close();
  }
});
