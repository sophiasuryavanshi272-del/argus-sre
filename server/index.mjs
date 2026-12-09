import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCanaryWorker } from './canaryWorker.mjs';
import { createIdlePipeline } from './defaults.mjs';
import { createTargetStore } from './gitTarget.mjs';
import { createPipelineRunner } from './pipeline.mjs';
import { createRuntimeState } from './state.mjs';
import { createTargetRouter } from './targetRoutes.mjs';
import { createRateLimiter, validateCheckoutPayload, validateSettingsPayload } from './validators.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DEFAULT_PORT = Number(process.env.PORT) || 4000;
const DEFAULT_ORIGINS = (
  process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4000'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * Builds the configured Express application for ARGUS Mission Control and the target service.
 * Allows injecting isolated repo dirs and test timing options without touching production data.
 */
export function createArgusApp(options = {}) {
  const runtimeBaseDir =
    options.baseDir ||
    (process.env.NODE_ENV === 'production'
      ? path.join(os.tmpdir(), 'argus-runtime')
      : undefined);
  const store = createTargetStore(runtimeBaseDir);
  store.initTargetEnvironment();

  const ctx = createRuntimeState(store, { geminiApiKey: options.geminiApiKey });
  const { runtime, sseClients, pushLog, getSnapshot, broadcast } = ctx;

  let activeBaseUrl = options.baseUrl || `http://127.0.0.1:${DEFAULT_PORT}`;
  const setBaseUrl = (url) => {
    activeBaseUrl = url;
  };

  const pipeline = createPipelineRunner(store, ctx, {
    delays: options.delays,
    getBaseUrl: () => activeBaseUrl,
  });

  const app = express();
  app.disable('x-powered-by');

  // Security headers across all responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://generativelanguage.googleapis.com;"
    );
    next();
  });

  app.use((req, res, next) => {
    const reqOrigin = req.headers.origin;
    const host = req.headers.host;
    const sameOriginAllowed =
      reqOrigin && host && (reqOrigin === `https://${host}` || reqOrigin === `http://${host}`);

    return cors({
      origin(origin, callback) {
        if (!origin || sameOriginAllowed || DEFAULT_ORIGINS.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by ARGUS CORS policy'));
        }
      },
      methods: ['GET', 'POST'],
    })(req, res, next);
  });

  app.use(express.json({ limit: '64kb' }));
  app.use('/api', createRateLimiter({ max: options.rateLimitMax ?? 240 }));

  // Target production microservice routes
  app.use('/target', createTargetRouter(store, ctx));

  // Mission Control API
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    sseClients.add(res);
    res.write(`data: ${JSON.stringify(getSnapshot())}\n\n`);
    req.on('close', () => sseClients.delete(res));
  });

  app.get('/api/state', (_req, res) => {
    res.json(getSnapshot());
  });

  app.post('/api/chaos/bad-commit', (_req, res) => {
    const result = store.deployBuggyCommit();
    pushLog('WARN', 'Chaos Console', `Deployed buggy Git commit ${result.sha} to target-repo/pricing.cjs`);
    broadcast();
    res.json({ ok: true, ...result });
  });

  app.post('/api/chaos/db-lock', (_req, res) => {
    runtime.dbLocked = true;
    runtime.dbLockPid = 48291;
    pushLog('WARN', 'Chaos Console', 'Triggered Primary PostgreSQL deadlock on table "orders" (PID 48291)');
    broadcast();
    res.json({ ok: true, pid: 48291 });
  });

  app.post('/api/chaos/auth-corrupt', (_req, res) => {
    const result = store.deployCorruptAuthCommit();
    pushLog('WARN', 'Chaos Console', `Committed corrupted JWT auth config (${result.sha})`);
    broadcast();
    res.json({ ok: true, ...result });
  });

  app.post('/api/agent/sabotage', (_req, res) => {
    runtime.sabotageArmed = !runtime.sabotageArmed;
    pushLog(
      'WARN',
      'Judge Sabotage',
      runtime.sabotageArmed
        ? '⚡ Sabotage ARMED — Strategy A will be blocked so ARGUS must self-adapt!'
        : 'Sabotage disarmed.'
    );
    broadcast();
    res.json({ ok: true, sabotageArmed: runtime.sabotageArmed });
  });

  app.post('/api/agent/approve', (_req, res) => {
    if (runtime.approvalResolver) {
      runtime.approvalResolver();
      return res.json({ ok: true, approved: true });
    }
    return res.status(409).json({ ok: false, message: 'No pending approval' });
  });

  app.post('/api/settings', (req, res) => {
    const check = validateSettingsPayload(req.body);
    if (!check.valid) {
      return res.status(400).json({ ok: false, error: check.error });
    }
    const { requireApproval, geminiApiKey, trafficPaused } = check.value;
    if (requireApproval !== undefined) runtime.requireApproval = requireApproval;
    if (geminiApiKey !== undefined) runtime.geminiApiKey = geminiApiKey;
    if (trafficPaused !== undefined) runtime.trafficPaused = trafficPaused;
    broadcast();
    return res.json({ ok: true, hasGeminiKey: Boolean(runtime.geminiApiKey) });
  });

  app.post('/api/reset', (_req, res) => {
    runtime.pipelineRunToken += 1;
    runtime.dbLocked = false;
    runtime.dbLockPid = null;
    runtime.sabotageArmed = false;
    runtime.endpointErrors = { '/target/health': 0, '/target/orders': 0, '/target/checkout': 0 };
    if (runtime.approvalResolver) runtime.approvalResolver();
    runtime.activeIncident = null;
    store.resetTargetRepoToHealthy();
    runtime.endpointHealth.primaryDb = { status: 'HEALTHY', detail: 'pg-primary-us-east' };
    runtime.endpointHealth.authGateway = { status: 'HEALTHY', detail: 'kid-prod-2026-v3' };
    runtime.pipeline = createIdlePipeline();
    pushLog('INFO', 'System Reset', 'Restored clean production baseline & cleared active locks.');
    broadcast();
    res.json({ ok: true });
  });

  app.post('/api/memory/clear', (_req, res) => {
    store.clearIncidentMemory();
    broadcast();
    res.json({ ok: true });
  });

  app.post('/api/probe-manual', async (req, res) => {
    const check = validateCheckoutPayload(req.body);
    if (!check.valid) {
      return res.status(400).json({ ok: false, error: check.error });
    }
    const resp = await fetch(`${activeBaseUrl}/target/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ name: 'Judge Manual Probe SKU', price: 79, qty: 1 }],
        couponCode: check.value.couponCode,
      }),
    });
    const body = await resp.json().catch(() => ({}));
    return res.json({ status: resp.status, body });
  });

  // Serve production Vite build when present (e.g. Cloud Run container)
  if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/target')) return next();
      return res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  // Safe JSON/CORS error handler
  app.use((err, _req, res, _next) => {
    if (err.message?.includes('CORS')) {
      return res.status(403).json({ ok: false, error: err.message });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ ok: false, error: 'Payload exceeds 64kb limit' });
    }
    return res.status(400).json({ ok: false, error: 'Malformed request' });
  });

  return { app, store, ctx, pipeline, setBaseUrl };
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const { app, ctx, pipeline, setBaseUrl } = createArgusApp();
  const server = app.listen(DEFAULT_PORT, '0.0.0.0', () => {
    setBaseUrl(`http://127.0.0.1:${DEFAULT_PORT}`);
    ctx.pushLog('INFO', 'ARGUS Core', `Autonomous SRE Mission Control + Real Target App running on :${DEFAULT_PORT}`);
    console.log(`ARGUS backend listening on http://localhost:${DEFAULT_PORT}`);
    startCanaryWorker({ ctx, pipeline, getBaseUrl: () => `http://127.0.0.1:${DEFAULT_PORT}` });
  });

  process.on('SIGTERM', () => server.close());
  process.on('SIGINT', () => server.close());
}
