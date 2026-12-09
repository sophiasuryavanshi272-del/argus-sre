import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startCanaryWorker } from '../../server/canaryWorker.mjs';
import { createArgusApp } from '../../server/index.mjs';

describe('ARGUS API & autonomous pipeline integration', () => {
  let tmpDir;
  let server;
  let baseUrl;
  let worker;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'argus-int-'));
    const instance = createArgusApp({
      baseDir: tmpDir,
      delays: {
        forensic: 30,
        fastForensic: 20,
        gate: 30,
        strategyA: 80,
        failPause: 30,
        strategyB: 50,
        verifyPause: 30,
      },
    });

    await new Promise((resolve) => {
      server = instance.app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        instance.setBaseUrl(baseUrl);
        worker = startCanaryWorker({
          ctx: instance.ctx,
          pipeline: instance.pipeline,
          getBaseUrl: () => baseUrl,
          intervalMs: 60,
        });
        resolve();
      });
    });
  });

  afterAll(async () => {
    worker?.stop();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('enforces security headers, CORS allowlist, and input validation', async () => {
    const health = await fetch(`${baseUrl}/target/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('x-content-type-options')).toBe('nosniff');
    expect(health.headers.get('x-frame-options')).toBe('DENY');
    expect(health.headers.get('permissions-policy')).toContain('camera=()');
    expect(health.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(health.headers.get('x-powered-by')).toBeNull();

    const badCors = await fetch(`${baseUrl}/api/state`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    expect(badCors.status).toBe(403);

    const badCheckout = await fetch(`${baseUrl}/target/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ price: -50, qty: 1 }] }),
    });
    expect(badCheckout.status).toBe(400);

    const badSettings = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geminiApiKey: 'bad key\nwith spaces' }),
    });
    expect(badSettings.status).toBe(400);
  });

  it('detects a bad commit, self-adapts to Strategy B under sabotage, and heals checkout back to 200', async () => {
    await fetch(`${baseUrl}/api/agent/sabotage`, { method: 'POST' });
    const chaosRes = await fetch(`${baseUrl}/api/chaos/bad-commit`, { method: 'POST' });
    expect(chaosRes.status).toBe(200);

    const brokenProbe = await fetch(`${baseUrl}/api/probe-manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).then((r) => r.json());
    expect(brokenProbe.status).toBe(500);

    let state = null;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 80));
      state = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
      if (state.activeIncident?.status === 'RESOLVED') break;
    }

    expect(state.activeIncident.status).toBe('RESOLVED');
    expect(state.activeIncident.sabotaged).toBe(true);
    expect(state.activeIncident.strategyUsed).toBe('Strategy B (Self-Adapted)');
    expect(state.latestPostMortem).toContain('Self-Adapted');

    const healedProbe = await fetch(`${baseUrl}/api/probe-manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).then((r) => r.json());
    expect(healedProbe.status).toBe(200);

    await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
  });

  it('pauses at the Safety Gate when approval mode is enabled and resolves upon approval', async () => {
    await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requireApproval: true }),
    });
    await fetch(`${baseUrl}/api/chaos/db-lock`, { method: 'POST' });

    let state = null;
    for (let i = 0; i < 35; i++) {
      await new Promise((r) => setTimeout(r, 60));
      state = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
      if (state.activeIncident?.status === 'AWAITING_APPROVAL') break;
    }
    expect(state.activeIncident.status).toBe('AWAITING_APPROVAL');

    const approveRes = await fetch(`${baseUrl}/api/agent/approve`, { method: 'POST' });
    expect(approveRes.status).toBe(200);

    for (let i = 0; i < 35; i++) {
      await new Promise((r) => setTimeout(r, 60));
      state = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
      if (state.activeIncident?.status === 'RESOLVED') break;
    }
    expect(state.activeIncident.status).toBe('RESOLVED');
    expect(state.dbLocked).toBe(false);

    // Idle approval returns 409 conflict
    const idleApprove = await fetch(`${baseUrl}/api/agent/approve`, { method: 'POST' });
    expect(idleApprove.status).toBe(409);

    // Disable approval gate and verify AUTH_CORRUPT autonomous revert + memory clear
    await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requireApproval: false }),
    });
    await fetch(`${baseUrl}/api/chaos/auth-corrupt`, { method: 'POST' });

    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 70));
      state = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
      if (state.activeIncident?.kind === 'AUTH_CORRUPT' && state.activeIncident?.status === 'RESOLVED') break;
    }
    expect(state.activeIncident.kind).toBe('AUTH_CORRUPT');
    expect(state.activeIncident.status).toBe('RESOLVED');
    expect(state.authHealthy).toBe(true);

    await fetch(`${baseUrl}/api/memory/clear`, { method: 'POST' });
    const cleared = await fetch(`${baseUrl}/api/state`).then((r) => r.json());
    expect(cleared.incidentMemory).toHaveLength(0);

    // Reject oversized (>64kb) and malformed JSON payloads cleanly
    const oversized = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geminiApiKey: 'a'.repeat(70000) }),
    });
    expect(oversized.status).toBe(413);

    const malformed = await fetch(`${baseUrl}/api/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    expect(malformed.status).toBe(400);

    // Verify SSE /api/stream delivers initial JSON state frame
    const sseController = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/stream`, { signal: sseController.signal });
    expect(sseRes.status).toBe(200);
    const reader = sseRes.body.getReader();
    const firstChunk = new TextDecoder().decode((await reader.read()).value);
    expect(firstChunk).toContain('data:');
    sseController.abort();
  });
});

