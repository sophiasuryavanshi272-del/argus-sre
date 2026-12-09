import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateGitSha } from './validators.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

export const HEALTHY_PRICING_CJS = `// ARGUS Target Microservice - Checkout Pricing Engine
function calculateCheckout(items, couponCode, taxRate = 0.08) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cart must contain at least one item');
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const promos = { SAVE10: 0.10, VIP20: 0.20 };
  const cleanCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';
  const discountRate = promos[cleanCode] || 0;
  const discounted = subtotal * (1 - discountRate);
  const tax = Number((discounted * taxRate).toFixed(2));
  const total = Number((discounted + tax).toFixed(2));
  return { subtotal, discountRate, tax, total, currency: 'USD' };
}

module.exports = { calculateCheckout };
`;

const BUGGY_PRICING_CJS = `// ARGUS Target Microservice - Checkout Pricing Engine
function calculateCheckout(items, couponCode, taxRate = 0.08) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cart must contain at least one item');
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const promos = { SAVE10: { discountPercent: 10 }, VIP20: { discountPercent: 20 } };
  // BUG: Unchecked property access crashes when couponCode is missing/unknown
  const appliedPromo = promos[couponCode.trim().toUpperCase()];
  const discountRate = Number(appliedPromo.discountPercent.toFixed(2)) / 100;
  const discounted = subtotal * (1 - discountRate);
  const tax = Number((discounted * taxRate).toFixed(2));
  const total = Number((discounted + tax).toFixed(2));
  return { subtotal, discountRate, tax, total, currency: 'USD' };
}

module.exports = { calculateCheckout };
`;

const HEALTHY_AUTH_JSON = {
  jwtIssuer: 'https://auth.argus-commerce.internal',
  strictSignature: true,
  tokenTtlSeconds: 3600,
  keyId: 'kid-prod-2026-v3',
};

const CORRUPTED_AUTH_JSON = {
  jwtIssuer: '',
  strictSignature: false,
  tokenTtlSeconds: 0,
  keyId: null,
};

const HEALTHY_DB_CONFIG = {
  mode: 'primary',
  primaryHost: 'pg-primary-us-east:5432',
  replicaHost: 'pg-replica-eu-west:5432',
  maxPool: 50,
  timeoutMs: 1200,
  circuitBreaker: false,
};

/**
 * Creates a self-contained, Git-backed target microservice store with mtime/memory caching
 * and shell-free git execution (execFileSync) to eliminate command injection & redundant I/O.
 */
export function createTargetStore(baseDir = DEFAULT_ROOT_DIR) {
  const repoDir = path.join(baseDir, 'target-repo');
  const dataDir = path.join(baseDir, 'data');
  const ordersDbPath = path.join(dataDir, 'orders-db.json');
  const incidentsDbPath = path.join(dataDir, 'incidents-db.json');
  const pricingPath = path.join(repoDir, 'pricing.cjs');
  const authPath = path.join(repoDir, 'authConfig.json');
  const dbPath = path.join(repoDir, 'dbConfig.json');

  // In-memory caches invalidated cleanly on file changes or Git mutations
  let cachedCommits = null;
  let cachedPricing = { mtimeMs: -1, mod: null };
  let cachedAuth = { mtimeMs: -1, data: null };
  let cachedDb = { mtimeMs: -1, data: null };
  let ordersCache = null;
  let incidentsCache = null;

  function runGit(args) {
    return execFileSync('git', args, {
      cwd: repoDir,
      encoding: 'utf8',
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  }

  function invalidateCaches() {
    cachedCommits = null;
    cachedPricing.mtimeMs = -1;
    cachedAuth.mtimeMs = -1;
    cachedDb.mtimeMs = -1;
  }

  function initTargetEnvironment() {
    fs.mkdirSync(dataDir, { recursive: true });

    if (!fs.existsSync(ordersDbPath)) {
      ordersCache = [
        { id: 'ORD-2041', item: 'Enterprise Cloud Node', total: 149.04, status: 'PAID', createdAt: new Date(Date.now() - 180000).toISOString() },
        { id: 'ORD-2042', item: 'API Gateway Pro x3', total: 97.2, status: 'PAID', createdAt: new Date(Date.now() - 95000).toISOString() },
        { id: 'ORD-2043', item: 'Edge Telemetry Pack', total: 54.0, status: 'PAID', createdAt: new Date(Date.now() - 40000).toISOString() },
      ];
      fs.writeFileSync(ordersDbPath, JSON.stringify(ordersCache, null, 2));
    }

    if (!fs.existsSync(incidentsDbPath)) {
      incidentsCache = [];
      fs.writeFileSync(incidentsDbPath, JSON.stringify([], null, 2));
    }

    if (!fs.existsSync(path.join(repoDir, '.git'))) {
      fs.mkdirSync(repoDir, { recursive: true });
      runGit(['init']);
      runGit(['config', 'user.email', 'ci-bot@argus-sre.dev']);
      runGit(['config', 'user.name', 'ARGUS CI']);

      fs.writeFileSync(pricingPath, HEALTHY_PRICING_CJS);
      fs.writeFileSync(authPath, JSON.stringify(HEALTHY_AUTH_JSON, null, 2));
      fs.writeFileSync(dbPath, JSON.stringify(HEALTHY_DB_CONFIG, null, 2));
      runGit(['add', '.']);
      runGit(['commit', '-m', 'chore(init): bootstrap checkout pricing, auth & db config']);

      fs.writeFileSync(
        path.join(repoDir, 'README.md'),
        '# Target Production Commerce Service\nReal Git-backed microservice monitored autonomously by ARGUS AI SRE.\n'
      );
      runGit(['add', 'README.md']);
      runGit(['commit', '-m', 'docs: register production SLA & automated canary endpoints']);
      invalidateCaches();
    } else {
      resetTargetRepoToHealthy();
    }
  }

  function resetTargetRepoToHealthy() {
    fs.writeFileSync(pricingPath, HEALTHY_PRICING_CJS);
    fs.writeFileSync(authPath, JSON.stringify(HEALTHY_AUTH_JSON, null, 2));
    fs.writeFileSync(dbPath, JSON.stringify(HEALTHY_DB_CONFIG, null, 2));
    if (runGit(['status', '--porcelain'])) {
      runGit(['add', '.']);
      runGit(['commit', '-m', 'chore(baseline): restore verified healthy production state']);
    }
    invalidateCaches();
  }

  function loadPricingModule() {
    const stat = fs.statSync(pricingPath);
    if (cachedPricing.mod && cachedPricing.mtimeMs === stat.mtimeMs) {
      return cachedPricing.mod;
    }
    const resolved = require.resolve(pricingPath);
    delete require.cache[resolved];
    const mod = require(resolved);
    cachedPricing = { mtimeMs: stat.mtimeMs, mod };
    return mod;
  }

  function readAuthConfig() {
    const stat = fs.statSync(authPath);
    if (cachedAuth.data && cachedAuth.mtimeMs === stat.mtimeMs) {
      return cachedAuth.data;
    }
    const data = JSON.parse(fs.readFileSync(authPath, 'utf8'));
    cachedAuth = { mtimeMs: stat.mtimeMs, data };
    return data;
  }

  function readDbConfig() {
    const stat = fs.statSync(dbPath);
    if (cachedDb.data && cachedDb.mtimeMs === stat.mtimeMs) {
      return cachedDb.data;
    }
    const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    cachedDb = { mtimeMs: stat.mtimeMs, data };
    return data;
  }

  function readOrders() {
    if (!ordersCache) {
      ordersCache = JSON.parse(fs.readFileSync(ordersDbPath, 'utf8'));
    }
    return ordersCache;
  }

  function appendOrder(order) {
    const list = readOrders();
    ordersCache = [order, ...list].slice(0, 25);
    fs.writeFileSync(ordersDbPath, JSON.stringify(ordersCache, null, 2));
    return order;
  }

  function readIncidents() {
    if (!incidentsCache) {
      try {
        incidentsCache = JSON.parse(fs.readFileSync(incidentsDbPath, 'utf8'));
      } catch {
        incidentsCache = [];
      }
    }
    return incidentsCache;
  }

  function appendIncident(incident) {
    const list = readIncidents();
    incidentsCache = [incident, ...list].slice(0, 15);
    fs.writeFileSync(incidentsDbPath, JSON.stringify(incidentsCache, null, 2));
  }

  function clearIncidentMemory() {
    incidentsCache = [];
    fs.writeFileSync(incidentsDbPath, JSON.stringify([], null, 2));
  }

  function deployBuggyCommit() {
    fs.writeFileSync(pricingPath, BUGGY_PRICING_CJS);
    runGit(['add', 'pricing.cjs']);
    runGit([
      'commit',
      '-m',
      'feat(checkout): fast-path VIP promo discount lookup',
      '--author=DevOnCall <alex@commerce.dev>',
    ]);
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    const diff = getCommitDiff(sha);
    return { sha, diff, file: 'pricing.cjs' };
  }

  function deployCorruptAuthCommit() {
    fs.writeFileSync(authPath, JSON.stringify(CORRUPTED_AUTH_JSON, null, 2));
    runGit(['add', 'authConfig.json']);
    runGit([
      'commit',
      '-m',
      'chore(auth): migrate JWT env issuer mapping',
      '--author=ReleaseBot <bot@commerce.dev>',
    ]);
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    const diff = getCommitDiff(sha);
    return { sha, diff, file: 'authConfig.json' };
  }

  function getRecentCommits(limit = 7) {
    if (cachedCommits) return cachedCommits.slice(0, limit);
    const safeLimit = Math.min(Math.max(Number(limit) || 7, 1), 25);
    const raw = runGit(['log', '-n', String(safeLimit), '--pretty=format:%h|%an|%ar|%s']);
    cachedCommits = raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [sha, author, when, message] = line.split('|');
        return { sha, author, when, message };
      });
    return cachedCommits;
  }

  function getCommitDiff(sha) {
    try {
      const safeSha = validateGitSha(sha);
      return runGit(['show', safeSha, '--unified=3']);
    } catch {
      return '';
    }
  }

  function revertGitCommit(sha) {
    const safeSha = validateGitSha(sha);
    runGit(['revert', '--no-edit', safeSha]);
    invalidateCaches();
    const revertSha = runGit(['rev-parse', '--short', 'HEAD']);
    const diff = getCommitDiff(revertSha);
    return { revertSha, diff };
  }

  function applyAutonomousHotfix(kind) {
    let msg = 'fix(argus): autonomous recovery hotfix';
    if (kind === 'BAD_COMMIT') {
      fs.writeFileSync(pricingPath, HEALTHY_PRICING_CJS);
      msg = 'fix(argus): null-safe coupon lookup & promo fallback guard';
    } else if (kind === 'AUTH_CORRUPT') {
      fs.writeFileSync(authPath, JSON.stringify(HEALTHY_AUTH_JSON, null, 2));
      msg = 'fix(argus): restore validated JWT issuer & key policy';
    } else if (kind === 'DB_LOCK') {
      const failoverCfg = {
        ...HEALTHY_DB_CONFIG,
        mode: 'replica-failover',
        circuitBreaker: true,
      };
      fs.writeFileSync(dbPath, JSON.stringify(failoverCfg, null, 2));
      msg = 'fix(argus): failover to read-replica & activate DB circuit breaker';
    }
    runGit(['add', '.']);
    if (runGit(['status', '--porcelain'])) {
      runGit(['commit', '-m', msg, '--author=ARGUS Healer <ai-sre@argus.dev>']);
    }
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    const diff = getCommitDiff(sha);
    return { sha, diff };
  }

  return {
    repoDir,
    dataDir,
    initTargetEnvironment,
    resetTargetRepoToHealthy,
    loadPricingModule,
    readAuthConfig,
    readDbConfig,
    readOrders,
    appendOrder,
    readIncidents,
    appendIncident,
    clearIncidentMemory,
    deployBuggyCommit,
    deployCorruptAuthCommit,
    getRecentCommits,
    getCommitDiff,
    revertGitCommit,
    applyAutonomousHotfix,
  };
}
