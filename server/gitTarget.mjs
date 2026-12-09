import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUGGY_PRICING_CJS,
  CORRUPTED_AUTH_JSON,
  createSeedOrders,
  HEALTHY_AUTH_JSON,
  HEALTHY_DB_CONFIG,
  HEALTHY_PRICING_CJS,
} from './targetTemplates.mjs';
import { validateGitSha } from './validators.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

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

  let cachedCommits = null;
  let cachedPricing = { mtimeMs: -1, mod: null };
  let cachedAuth = { mtimeMs: -1, data: null };
  let cachedDb = { mtimeMs: -1, data: null };
  let ordersCache = null;
  let incidentsCache = null;

  const runGit = (args) =>
    execFileSync('git', args, { cwd: repoDir, encoding: 'utf8', shell: false, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  const invalidateCaches = () => {
    cachedCommits = null;
    cachedPricing.mtimeMs = -1;
    cachedAuth.mtimeMs = -1;
    cachedDb.mtimeMs = -1;
  };

  function initTargetEnvironment() {
    fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(ordersDbPath)) {
      ordersCache = createSeedOrders();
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
      fs.writeFileSync(path.join(repoDir, 'README.md'), '# Target Production Commerce Service\nMonitored by ARGUS AI SRE.\n');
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
    if (cachedPricing.mod && cachedPricing.mtimeMs === stat.mtimeMs) return cachedPricing.mod;
    const resolved = require.resolve(pricingPath);
    delete require.cache[resolved];
    const mod = require(resolved);
    cachedPricing = { mtimeMs: stat.mtimeMs, mod };
    return mod;
  }

  function readCachedJson(filePath, cacheRef) {
    const stat = fs.statSync(filePath);
    if (cacheRef.data && cacheRef.mtimeMs === stat.mtimeMs) return cacheRef.data;
    cacheRef.data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    cacheRef.mtimeMs = stat.mtimeMs;
    return cacheRef.data;
  }

  const readAuthConfig = () => readCachedJson(authPath, cachedAuth);
  const readDbConfig = () => readCachedJson(dbPath, cachedDb);

  function readOrders() {
    if (!ordersCache) ordersCache = JSON.parse(fs.readFileSync(ordersDbPath, 'utf8'));
    return ordersCache;
  }

  function appendOrder(order) {
    ordersCache = [order, ...readOrders()].slice(0, 25);
    fs.writeFileSync(ordersDbPath, JSON.stringify(ordersCache, null, 2));
    return order;
  }

  function readIncidents() {
    if (!incidentsCache) {
      const raw = fs.readFileSync(incidentsDbPath, 'utf8');
      incidentsCache = raw.trim() ? JSON.parse(raw) : [];
    }
    return incidentsCache;
  }

  function appendIncident(incident) {
    incidentsCache = [incident, ...readIncidents()].slice(0, 15);
    fs.writeFileSync(incidentsDbPath, JSON.stringify(incidentsCache, null, 2));
  }

  function clearIncidentMemory() {
    incidentsCache = [];
    fs.writeFileSync(incidentsDbPath, JSON.stringify([], null, 2));
  }

  function deployBuggyCommit() {
    fs.writeFileSync(pricingPath, BUGGY_PRICING_CJS);
    runGit(['add', 'pricing.cjs']);
    runGit(['commit', '-m', 'feat(checkout): fast-path VIP promo discount lookup', '--author=DevOnCall <alex@commerce.dev>']);
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    return { sha, diff: getCommitDiff(sha), file: 'pricing.cjs' };
  }

  function deployCorruptAuthCommit() {
    fs.writeFileSync(authPath, JSON.stringify(CORRUPTED_AUTH_JSON, null, 2));
    runGit(['add', 'authConfig.json']);
    runGit(['commit', '-m', 'chore(auth): migrate JWT env issuer mapping', '--author=ReleaseBot <bot@commerce.dev>']);
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    return { sha, diff: getCommitDiff(sha), file: 'authConfig.json' };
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
    const safeSha = validateGitSha(sha);
    return runGit(['show', safeSha, '--unified=3']);
  }

  function revertGitCommit(sha) {
    const safeSha = validateGitSha(sha);
    runGit(['revert', '--no-edit', safeSha]);
    invalidateCaches();
    const revertSha = runGit(['rev-parse', '--short', 'HEAD']);
    return { revertSha, diff: getCommitDiff(revertSha) };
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
      fs.writeFileSync(dbPath, JSON.stringify({ ...HEALTHY_DB_CONFIG, mode: 'replica-failover', circuitBreaker: true }, null, 2));
      msg = 'fix(argus): failover to read-replica & activate DB circuit breaker';
    }
    runGit(['add', '.']);
    if (runGit(['status', '--porcelain'])) {
      runGit(['commit', '-m', msg, '--author=ARGUS Healer <ai-sre@argus.dev>']);
    }
    invalidateCaches();
    const sha = runGit(['rev-parse', '--short', 'HEAD']);
    return { sha, diff: getCommitDiff(sha) };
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
