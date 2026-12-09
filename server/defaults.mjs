/**
 * Shared baseline constants for ARGUS Mission Control pipeline, workflows, and endpoint telemetry.
 */
export function createIdlePipeline() {
  return {
    probe: 'ACTIVE',
    watcher: 'WATCHING',
    forensic: 'IDLE',
    gate: 'IDLE',
    healerA: 'IDLE',
    healerB: 'IDLE',
    verifier: 'IDLE',
  };
}

export function createDefaultEndpointHealth() {
  return {
    health: { status: 200, latencyMs: 11, okCount: 0, errCount: 0 },
    orders: { status: 200, latencyMs: 24, okCount: 0, errCount: 0 },
    checkout: { status: 200, latencyMs: 36, okCount: 0, errCount: 0 },
    primaryDb: { status: 'HEALTHY', detail: 'pg-primary-us-east' },
    authGateway: { status: 'HEALTHY', detail: 'kid-prod-2026-v3' },
  };
}

export function createInitialWorkflows() {
  return [
    { id: 'WF-01', name: 'Synthetic Canary Probe', desc: 'Fires real HTTP checks to /health, /orders, /checkout', status: 'RUNNING', runs: 0 },
    { id: 'WF-02', name: 'Anomaly & Error-Budget Watcher', desc: 'Detects 5xx bursts & latency spikes in <2s', status: 'WATCHING', runs: 0 },
    { id: 'WF-03', name: 'Git Commit & Stack Correlator', desc: 'Links runtime stack traces to exact Git diffs', status: 'STANDBY', runs: 0 },
    { id: 'WF-04', name: 'Self-Adapting Healer (A → B)', desc: 'Reverts bad commits or hotfixes on sabotage', status: 'STANDBY', runs: 0 },
    { id: 'WF-05', name: 'Incident Memory Matcher', desc: 'Matches recurring signatures for instant fast-path', status: 'STANDBY', runs: 0 },
    { id: 'WF-06', name: 'Slack & Post-Mortem Publisher', desc: 'Dispatches alerts & Markdown RCA automatically', status: 'STANDBY', runs: 0 },
  ];
}

