import { randomUUID } from 'node:crypto';
import {
  createDefaultEndpointHealth,
  createIdlePipeline,
  createInitialWorkflows,
} from './defaults.mjs';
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
    endpointHealth: createDefaultEndpointHealth(),
    pipeline: createIdlePipeline(),
    workflows: createInitialWorkflows(),
  };

  function pushLog(level, source, message, stack = '') {
    const entry = {
      id: `${Date.now()}-${randomUUID().slice(0, 6)}`,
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
      if (res.writableEnded || res.destroyed) {
        sseClients.delete(res);
        continue;
      }
      res.write(payload);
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
