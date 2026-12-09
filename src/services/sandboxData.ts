import { ArgusSnapshot } from '../types';

export const SANDBOX_DIFFS = {
  BAD_COMMIT: {
    suspect: `commit c8f3a1b\nAuthor: DevOnCall <alex@commerce.dev>\n\n    feat(checkout): fast-path VIP promo discount lookup\n\ndiff --git a/pricing.cjs b/pricing.cjs\n@@ -6,7 +6,8 @@ function calculateCheckout(items, couponCode) {\n-  const cleanCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';\n+  const appliedPromo = promos[couponCode.trim().toUpperCase()];\n+  const discountRate = Number(appliedPromo.discountPercent.toFixed(2)) / 100;`,
    fixA: `commit a4d29e1\nAuthor: ARGUS Healer <ai-sre@argus.dev>\n\n    Revert "feat(checkout): fast-path VIP promo discount lookup"\n\ndiff --git a/pricing.cjs b/pricing.cjs\n-  const appliedPromo = promos[couponCode.trim().toUpperCase()];\n+  const cleanCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';`,
    fixB: `commit f9b120c\nAuthor: ARGUS Healer <ai-sre@argus.dev>\n\n    fix(argus): null-safe coupon lookup & promo fallback guard\n\ndiff --git a/pricing.cjs b/pricing.cjs\n-  const appliedPromo = promos[couponCode.trim().toUpperCase()];\n-  const discountRate = Number(appliedPromo.discountPercent.toFixed(2)) / 100;\n+  const promos = { SAVE10: 0.10, VIP20: 0.20 };\n+  const cleanCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';\n+  const discountRate = promos[cleanCode] || 0;`,
  },
  AUTH_CORRUPT: {
    suspect: `commit 7e91c40\nAuthor: ReleaseBot <bot@commerce.dev>\n\n    chore(auth): migrate JWT env issuer mapping\n\ndiff --git a/authConfig.json b/authConfig.json\n-  "jwtIssuer": "https://auth.argus-commerce.internal",\n-  "keyId": "kid-prod-2026-v3"\n+  "jwtIssuer": "",\n+  "keyId": null`,
    fixA: `commit 51c8f02\nAuthor: ARGUS Healer <ai-sre@argus.dev>\n\n    Revert "chore(auth): migrate JWT env issuer mapping"`,
    fixB: `commit 93d4a77\nAuthor: ARGUS Healer <ai-sre@argus.dev>\n\n    fix(argus): restore validated JWT issuer & key policy`,
  },
  DB_LOCK: {
    suspect: '// Runtime deadlock detected on pg-primary-us-east (PID 48291)',
    fixA: '// Released Primary DB PID 48291 lock & cleared transaction queue',
    fixB: `diff --git a/dbConfig.json b/dbConfig.json\n-  "mode": "primary",\n-  "circuitBreaker": false\n+  "mode": "replica-failover",\n+  "circuitBreaker": true`,
  },
} as const;

export function createInitialSandboxSnapshot(nowStr: string): ArgusSnapshot {
  return {
    serverTime: nowStr,
    requireApproval: false,
    sabotageArmed: false,
    hasGeminiKey: false,
    trafficPaused: false,
    dbLocked: false,
    dbMode: 'primary',
    circuitBreaker: false,
    authHealthy: true,
    totalSavedUsd: 0,
    totalHealedCount: 0,
    activeIncident: null,
    latestPostMortem: null,
    endpointHealth: {
      health: { status: 200, latencyMs: 11, okCount: 4, errCount: 0 },
      orders: { status: 200, latencyMs: 22, okCount: 4, errCount: 0 },
      checkout: { status: 200, latencyMs: 29, okCount: 4, errCount: 0 },
      primaryDb: { status: 'HEALTHY', detail: 'pg-primary-us-east' },
      authGateway: { status: 'HEALTHY', detail: 'kid-prod-2026-v3' },
    },
    pipeline: {
      probe: 'ACTIVE',
      watcher: 'WATCHING',
      forensic: 'IDLE',
      gate: 'IDLE',
      healerA: 'IDLE',
      healerB: 'IDLE',
      verifier: 'IDLE',
    },
    workflows: [
      { id: 'WF-01', name: 'Synthetic Canary Probe', desc: 'Fires HTTP checks to /health, /orders, /checkout', status: 'RUNNING', runs: 4 },
      { id: 'WF-02', name: 'Anomaly & Error-Budget Watcher', desc: 'Detects 5xx bursts & latency spikes in <2s', status: 'WATCHING', runs: 0 },
      { id: 'WF-03', name: 'Git Commit & Stack Correlator', desc: 'Links runtime stack traces to exact Git diffs', status: 'STANDBY', runs: 0 },
      { id: 'WF-04', name: 'Self-Adapting Healer (A → B)', desc: 'Reverts bad commits or hotfixes on sabotage', status: 'STANDBY', runs: 0 },
      { id: 'WF-05', name: 'Incident Memory Matcher', desc: 'Matches recurring signatures for instant fast-path', status: 'STANDBY', runs: 0 },
      { id: 'WF-06', name: 'Slack & Post-Mortem Publisher', desc: 'Dispatches alerts & Markdown RCA automatically', status: 'STANDBY', runs: 0 },
    ],
    commits: [
      { sha: 'b71a0e4', author: 'ARGUS CI', when: '2m ago', message: 'docs: register production SLA & automated canary endpoints' },
      { sha: '39c02f8', author: 'ARGUS CI', when: '5m ago', message: 'chore(init): bootstrap checkout pricing, auth & db config' },
    ],
    logs: [{ id: 'init', time: nowStr, level: 'INFO', source: 'ARGUS Edge Sandbox', message: 'Browser SRE Mission Control active.' }],
    trafficFeed: [],
    metricsSeries: [
      { time: nowStr, latencyMs: 18, errorRate: 0 },
      { time: nowStr, latencyMs: 21, errorRate: 0 },
    ],
    incidentMemory: [],
  };
}

