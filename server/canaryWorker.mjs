import { nowLabel } from './state.mjs';

const PROBE_ENDPOINTS = [
  { path: '/target/health', method: 'GET' },
  { path: '/target/orders', method: 'GET' },
  { path: '/target/checkout', method: 'POST' },
];

/**
 * Starts the continuous synthetic canary traffic loop probing all target endpoints.
 * Triggers the autonomous pipeline whenever any endpoint records >= 2 consecutive errors.
 */
export function startCanaryWorker({ ctx, pipeline, getBaseUrl, intervalMs = 1200 }) {
  let tickIndex = 0;

  async function runTick() {
    const { runtime, pushLog, bumpWorkflow, broadcast } = ctx;
    if (runtime.trafficPaused) return;
    const baseUrl = getBaseUrl();
    if (!baseUrl) return;

    tickIndex += 1;
    let totalLatency = 0;
    let failedCount = 0;
    let firstErrMsg = '';
    let firstErrStack = '';

    for (const target of PROBE_ENDPOINTS) {
      const t0 = performance.now();
      try {
        const resp = await fetch(`${baseUrl}${target.path}`, {
          method: target.method,
          headers: { 'Content-Type': 'application/json' },
          body:
            target.method === 'POST'
              ? JSON.stringify({
                  items: [{ name: 'Pro Seat', price: 49, qty: 1 }],
                  couponCode: tickIndex % 6 === 0 ? 'SAVE10' : null,
                })
              : undefined,
        });
        const latencyMs = Math.round(performance.now() - t0 + 12);
        totalLatency += latencyMs;
        const data = await resp.json().catch(() => ({}));

        runtime.trafficFeed = [
          {
            id: `${Date.now()}-${tickIndex}-${target.path}`,
            time: nowLabel(),
            method: target.method,
            path: target.path,
            status: resp.status,
            latencyMs,
            detail: resp.ok ? data?.order?.id || data?.dbMode || 'OK' : data?.error || 'Server Error',
          },
          ...runtime.trafficFeed,
        ].slice(0, 24);

        if (!resp.ok) {
          failedCount += 1;
          runtime.endpointErrors[target.path] = (runtime.endpointErrors[target.path] || 0) + 1;
          if (!firstErrMsg) {
            firstErrMsg = data?.error || `HTTP ${resp.status}`;
            firstErrStack = data?.stack || '';
          }
          pushLog('ERROR', target.path, `${resp.status} ${data?.error || 'Request failed'}`, data?.stack || '');
        } else {
          runtime.endpointErrors[target.path] = 0;
        }
      } catch (err) {
        failedCount += 1;
        runtime.endpointErrors[target.path] = (runtime.endpointErrors[target.path] || 0) + 1;
        pushLog('ERROR', 'Canary Probe', err.message);
      }
    }

    const avgLatency = Math.round(totalLatency / PROBE_ENDPOINTS.length);
    const errRate = Math.round((failedCount / PROBE_ENDPOINTS.length) * 100);
    runtime.metricsSeries = [
      ...runtime.metricsSeries,
      { time: nowLabel(), latencyMs: avgLatency, errorRate: errRate },
    ].slice(-28);

    bumpWorkflow('WF-01', 'RUNNING');

    const maxConsecutive = Math.max(...Object.values(runtime.endpointErrors));
    if (maxConsecutive >= 2 && firstErrMsg) {
      pipeline.trigger(firstErrMsg, firstErrStack);
    }

    broadcast();
  }

  const timerId = setInterval(runTick, intervalMs);
  return {
    runTick,
    stop: () => clearInterval(timerId),
  };
}

