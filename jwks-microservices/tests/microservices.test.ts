import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthApp } from '../services/auth-service/src/app.js';
import { createCatalogueApp } from '../services/catalogue-service/src/app.js';
import { createOrderApp } from '../services/order-service/src/app.js';

function listenOnEphemeralPort(app: import('express').Express): Promise<{ server: Server; url: string }> {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

describe('JWKS Microservices Integration', () => {
  let authServer: Server;
  let catalogueServer: Server;
  let orderServer: Server;

  let authUrl: string;
  let catalogueUrl: string;
  let orderUrl: string;

  let tempRoot: string;
  let keysDir: string;
  let publicDir: string;

  beforeAll(async () => {
    tempRoot = mkdtempSync(path.join(os.tmpdir(), 'jwks-ms-test-'));
    keysDir = path.join(tempRoot, '.keys');
    publicDir = path.join(tempRoot, 'public');

    const authCtx = await createAuthApp({ keysDir, publicDir });
    const authListening = await listenOnEphemeralPort(authCtx.app);
    authServer = authListening.server;
    authUrl = authListening.url;

    const jwksUrl = `${authUrl}/.well-known/jwks.json`;

    const catalogueCtx = createCatalogueApp({ jwksUrl });
    const catalogueListening = await listenOnEphemeralPort(catalogueCtx.app);
    catalogueServer = catalogueListening.server;
    catalogueUrl = catalogueListening.url;

    const orderCtx = createOrderApp({ jwksUrl, catalogueUrl });
    const orderListening = await listenOnEphemeralPort(orderCtx.app);
    orderServer = orderListening.server;
    orderUrl = orderListening.url;
  });

  afterAll(async () => {
    await Promise.all([
      closeServer(orderServer),
      closeServer(catalogueServer),
      closeServer(authServer),
    ]);
    rmSync(tempRoot, { recursive: true, force: true });
  });

  it('exposes a valid RS256 JWKS document', async () => {
    const res = await fetch(`${authUrl}/.well-known/jwks.json`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { keys: Array<{ kty: string; alg: string; kid: string; use: string }> };
    expect(body.keys).toHaveLength(1);
    expect(body.keys[0].kty).toBe('RSA');
    expect(body.keys[0].alg).toBe('RS256');
    expect(body.keys[0].use).toBe('sig');
    expect(body.keys[0].kid).toMatch(/^key-/);
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const orderRes = await fetch(`${orderUrl}/orders`);
    expect(orderRes.status).toBe(401);

    const catWriteRes = await fetch(`${catalogueUrl}/catalogue/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', price: 10, stock: 5, category: 'test' }),
    });
    expect(catWriteRes.status).toBe(401);
  });

  it('allows public catalogue reads and enforces admin role on catalogue writes', async () => {
    // Public read
    const listRes = await fetch(`${catalogueUrl}/catalogue/products`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { products: Array<{ id: string }> };
    expect(listBody.products.length).toBeGreaterThanOrEqual(4);

    // Login as regular user
    const userLoginRes = await fetch(`${authUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'user123' }),
    });
    expect(userLoginRes.status).toBe(200);
    const { accessToken: userToken } = (await userLoginRes.json()) as { accessToken: string };

    // Regular user cannot create product
    const forbiddenRes = await fetch(`${catalogueUrl}/catalogue/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ name: 'Unauthorized Item', price: 10, stock: 5, category: 'test' }),
    });
    expect(forbiddenRes.status).toBe(403);

    // Login as admin
    const adminLoginRes = await fetch(`${authUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin123' }),
    });
    expect(adminLoginRes.status).toBe(200);
    const { accessToken: adminToken } = (await adminLoginRes.json()) as { accessToken: string };

    // Admin can create product
    const createRes = await fetch(`${catalogueUrl}/catalogue/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Webcam 1080p',
        description: 'HD USB webcam',
        price: 59.99,
        stock: 10,
        category: 'peripherals',
      }),
    });
    expect(createRes.status).toBe(201);
  });

  it('creates an order across order-service and catalogue-service using JWKS verification', async () => {
    // Register a fresh customer
    const registerRes = await fetch(`${authUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'alice@example.com',
        name: 'Alice',
        password: 'password123',
      }),
    });
    expect(registerRes.status).toBe(201);
    const { accessToken: aliceToken } = (await registerRes.json()) as { accessToken: string };

    // Create an order for 2x prod-1 ($129.99) + 1x prod-2 ($49.50)
    const orderRes = await fetch(`${orderUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({
        items: [
          { productId: 'prod-1', quantity: 2 },
          { productId: 'prod-2', quantity: 1 },
        ],
      }),
    });
    expect(orderRes.status).toBe(201);
    const orderBody = (await orderRes.json()) as {
      order: { id: string; totalAmount: number; status: string; items: unknown[] };
    };
    expect(orderBody.order.status).toBe('CONFIRMED');
    expect(orderBody.order.totalAmount).toBe(309.48);
    expect(orderBody.order.items).toHaveLength(2);

    // Verify stock was decremented in catalogue-service (prod-1 started at 25 -> 23)
    const prodRes = await fetch(`${catalogueUrl}/catalogue/products/prod-1`);
    const prodBody = (await prodRes.json()) as { product: { stock: number } };
    expect(prodBody.product.stock).toBe(23);

    // Verify insufficient stock returns 409
    const failOrderRes = await fetch(`${orderUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aliceToken}`,
      },
      body: JSON.stringify({
        items: [{ productId: 'prod-4', quantity: 999 }],
      }),
    });
    expect(failOrderRes.status).toBe(409);
  });

  it('supports live JWKS key rotation while keeping existing tokens valid', async () => {
    const adminLoginRes = await fetch(`${authUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin123' }),
    });
    const { accessToken: oldToken } = (await adminLoginRes.json()) as { accessToken: string };

    // Rotate signing key
    const rotateRes = await fetch(`${authUrl}/auth/rotate-keys`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    expect(rotateRes.status).toBe(200);
    const rotateBody = (await rotateRes.json()) as { activeKid: string; totalKeys: number };
    expect(rotateBody.totalKeys).toBe(2);

    // Login again to get a token signed with the new key
    const newLoginRes = await fetch(`${authUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'admin123' }),
    });
    const { accessToken: newToken } = (await newLoginRes.json()) as { accessToken: string };

    // Both old and new tokens should be accepted by order-service via JWKS
    const oldOrderCheck = await fetch(`${orderUrl}/orders`, {
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    expect(oldOrderCheck.status).toBe(200);

    const newOrderCheck = await fetch(`${orderUrl}/orders`, {
      headers: { Authorization: `Bearer ${newToken}` },
    });
    expect(newOrderCheck.status).toBe(200);
  });

  it('persists public/private .pem files in .keys/ and public JWKS in .well-known/jwks.json across restarts', async () => {
    const publicJwksDisk = JSON.parse(
      readFileSync(path.join(publicDir, '.well-known', 'jwks.json'), 'utf-8')
    ) as { keys: Array<Record<string, unknown>> };
    const keysIndexDisk = JSON.parse(
      readFileSync(path.join(keysDir, 'keys.json'), 'utf-8')
    ) as { keys: Array<{ kid: string; privateKeyFile: string; publicKeyFile: string }> };

    const activePrivatePem = readFileSync(path.join(keysDir, 'private.pem'), 'utf-8');
    const activePublicPem = readFileSync(path.join(keysDir, 'public.pem'), 'utf-8');

    expect(publicJwksDisk.keys.length).toBeGreaterThanOrEqual(1);
    expect(publicJwksDisk.keys[0].d).toBeUndefined();
    expect(activePrivatePem).toContain('-----BEGIN PRIVATE KEY-----');
    expect(activePublicPem).toContain('-----BEGIN PUBLIC KEY-----');
    expect(keysIndexDisk.keys[0].privateKeyFile).toMatch(/\.private\.pem$/);
    expect(keysIndexDisk.keys[0].publicKeyFile).toMatch(/\.public\.pem$/);

    // Simulate restarting auth-service with the same directories
    const restartedAuth = await createAuthApp({ keysDir, publicDir });
    expect(restartedAuth.jwksManager.getActiveKid()).toBe(keysIndexDisk.keys[0].kid);
  });
});
