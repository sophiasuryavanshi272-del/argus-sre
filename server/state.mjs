import { redactSensitiveText } from './validators.mjs';

export function nowLabel() {
  return new Date().toLocaleTimeString('en-US', { hour12: false });
}

/**
 * Creates an encapsulated Mission Control runtime state store and SSE broadcaster.
 */
export function createRuntimeState(store, options = {}) {
  const sseClients = new Set();

  const runtime = {
    dbLocked: false,
    dbLockPid: null,
    requireApproval: false,
    sabotageArmed: false,
    geminiApiKey: (options.geminiApiKey || process.env.GEMINI_API_KEY || '').trim(),
    trafficPaused: false,
    endpointErrors: { '/target/health': 0, '/target/orders': 0, '/target/checkout': 0 },
    totalSavedUsd: 0,
    totalHealedCount: 0,
    incidentCounter: 101,
    pipelineRunToken: 0,
    approvalResolver: null,
    activeIncident: null,
    latestPostMortem: null,
    logs: [],
    trafficFeed: [],
    metricsSeries: [],
    endpointHealth: {
      health: { status: 200, latencyMs: 11, okCount: 0, errCount: 0 },
      orders: { status: 200, latencyMs: 24, okCount: 0, errCount: 0 },
      checkout: { status: 200, latencyMs: 36, okCount: 0, errCount: 0 },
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
      { id: 'WF-01', name: 'Synthetic Canary Probe', desc: 'Fires real HTTP checks to /health, /orders, /checkout', status: 'RUNNING', runs: 0 },
      { id: 'WF-02', name: 'Anomaly & Error-Budget Watcher', desc: 'Detects 5xx bursts & latency spikes in <2s', status: 'WATCHING', runs: 0 },
      { id: 'WF-03', name: 'Git Commit & Stack Correlator', desc: 'Links runtime stack traces to exact Git diffs', status: 'STANDBY', runs: 0 },
      { id: 'WF-04', name: 'Self-Adapting Healer (A → B)', desc: 'Reverts bad commits or hotfixes on sabotage', status: 'STANDBY', runs: 0 },
      { id: 'WF-05', name: 'Incident Memory Matcher', desc: 'Matches recurring signatures for instant fast-path', status: 'STANDBY', runs: 0 },
      { id: 'WF-06', name: 'Slack & Post-Mortem Publisher', desc: 'Dispatches alerts & Markdown RCA automatically', status: 'STANDBY', runs: 0 },
    ],
  };

  function pushLog(level, source, message, stack = '') {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: nowLabel(),
      level,
      source,
      message: redactSensitiveText(message),
      stack: redactSensitiveText(stack),
    };
    runtime.logs = [entry, ...runtime.logs].slice(0, 40);
  }

  function bumpWorkflow(id, status) {
    runtime.workflows = runtime.workflows.map((wf) =>
      wf.id === id
        ? { ...wf, status, runs: wf.runs + (status === 'DONE' || status === 'RUNNING' ? 1 : 0) }
        : wf
    );
  }

  function addTimeline(agent, message) {
    if (!runtime.activeIncident) return;
    runtime.activeIncident.timeline.push({
      time: nowLabel(),
      agent,
      message: redactSensitiveText(message),
    });
  }

  function getSnapshot() {
    const dbCfg = store.readDbConfig();
    const authCfg = store.readAuthConfig();
    return {
      serverTime: nowLabel(),
      requireApproval: runtime.requireApproval,
      sabotageArmed: runtime.sabotageArmed,
      hasGeminiKey: Boolean(runtime.geminiApiKey),
      trafficPaused: runtime.trafficPaused,
      dbLocked: runtime.dbLocked,
      dbMode: dbCfg.mode,
      circuitBreaker: dbCfg.circuitBreaker,
      authHealthy: Boolean(authCfg.jwtIssuer && authCfg.keyId),
      totalSavedUsd: runtime.totalSavedUsd,
      totalHealedCount: runtime.totalHealedCount,
      activeIncident: runtime.activeIncident,
      latestPostMortem: runtime.latestPostMortem,
      endpointHealth: runtime.endpointHealth,
      pipeline: runtime.pipeline,
      workflows: runtime.workflows,
      commits: store.getRecentCommits(6),
      logs: runtime.logs.slice(0, 20),
      trafficFeed: runtime.trafficFeed.slice(0, 18),
      metricsSeries: runtime.metricsSeries.slice(-28),
      incidentMemory: store.readIncidents(),
    };
  }

  function broadcast() {
    if (sseClients.size === 0) return;
    const payload = `data: ${JSON.stringify(getSnapshot())}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  return {
    runtime,
    sseClients,
    pushLog,
    bumpWorkflow,
    addTimeline,
    getSnapshot,
    broadcast,
  };
}

