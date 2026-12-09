import { ArgusSnapshot, IncidentData } from '../types';
import { createInitialSandboxSnapshot, SANDBOX_DIFFS } from './sandboxData';

type FaultKind = 'BAD_COMMIT' | 'DB_LOCK' | 'AUTH_CORRUPT';
const nowLabel = () => new Date().toLocaleTimeString('en-US', { hour12: false });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const FAULT_ERRORS: Record<FaultKind, { error: string; file: string; cause: string; a: string; b: string }> = {
  DB_LOCK: {
    error: 'ETIMEDOUT: Primary DB lock wait timeout exceeded (PID 48291)',
    file: 'pg-primary-us-east',
    cause: 'Primary PostgreSQL table "orders" deadlocked under PID 48291.',
    a: 'Kill blocking PID 48291',
    b: 'Failover to pg-replica-eu-west + circuit breaker',
  },
  AUTH_CORRUPT: {
    error: 'ERR_INVALID_AUTH_CONFIG: Missing jwtIssuer signing key',
    file: 'authConfig.json',
    cause: 'Commit 7e91c40 cleared jwtIssuer & keyId inside authConfig.json.',
    a: 'Git Revert 7e91c40',
    b: 'Deploy validated JWT issuer schema',
  },
  BAD_COMMIT: {
    error: "TypeError: Cannot read properties of null (reading 'trim')",
    file: 'pricing.cjs:10',
    cause: 'Commit c8f3a1b introduced unchecked couponCode.trim() in pricing.cjs:10.',
    a: 'Git Revert c8f3a1b',
    b: 'Deploy null-safe hotfix guard',
  },
};

/**
 * Self-contained browser runtime engine used automatically when ARGUS is hosted
 * on static edge platforms (Vercel / Netlify) without a Node backend process.
 */
export function createBrowserSandbox(onUpdate: (snap: ArgusSnapshot) => void) {
  let state: ArgusSnapshot = createInitialSandboxSnapshot(nowLabel());
  let activeFault: FaultKind | null = null;
  let consecutiveErr = 0;
  let incNum = 101;
  let logSeq = 1;
  let orderSeq = 3001;
  let approvalResolve: (() => void) | null = null;
  let geminiKey = '';

  const emit = () => {
    state = { ...state, serverTime: nowLabel() };
    onUpdate(structuredClone(state));
  };

  const pushLog = (level: 'INFO' | 'WARN' | 'ERROR', source: string, message: string) => {
    state.logs = [{ id: `${Date.now()}-${logSeq++}`, time: nowLabel(), level, source, message }, ...state.logs].slice(0, 20);
  };

  const bumpWf = (id: string, status: ArgusSnapshot['workflows'][number]['status']) => {
    state.workflows = state.workflows.map((w) => (w.id === id ? { ...w, status, runs: w.runs + 1 } : w));
  };

  async function runRecovery(kind: FaultKind) {
    if (state.activeIncident && state.activeIncident.status !== 'RESOLVED') return;
    const id = `INC-${incNum++}`;
    const t0 = Date.now();
    const matched = state.incidentMemory.find((m) => m.kind === kind) || null;
    const meta = FAULT_ERRORS[kind];

    const inc: IncidentData = {
      id,
      kind,
      status: 'DETECTED',
      detectedAt: nowLabel(),
      resolvedAt: null,
      mttrSeconds: null,
      savedUsd: null,
      matchedMemoryId: matched?.id || null,
      errorSample: meta.error,
      stackSample: 'at calculateCheckout (target-repo/pricing.cjs:10:42)',
      suspectedDiff: SANDBOX_DIFFS[kind].suspect,
      fixDiff: '',
      sabotaged: false,
      strategyUsed: 'Strategy A',
      forensic: null,
      slackAlert: null,
      timeline: [{ time: nowLabel(), agent: 'Watcher Agent', message: `Detected 5xx burst (${kind}).` }],
    };

    state.activeIncident = inc;
    state.pipeline = { probe: 'ALERT', watcher: 'DONE', forensic: 'RUNNING', gate: 'IDLE', healerA: 'IDLE', healerB: 'IDLE', verifier: 'IDLE' };
    bumpWf('WF-02', 'TRIGGERED');
    bumpWf('WF-03', 'RUNNING');
    emit();

    await sleep(700);
    inc.status = 'DIAGNOSED';
    inc.forensic = {
      rootCause: meta.cause,
      offendingSha: kind === 'DB_LOCK' ? 'runtime-pid-48291' : state.commits[0].sha,
      offendingFile: meta.file,
      strategyA: meta.a,
      strategyB: meta.b,
      confidence: matched ? 99 : 97,
      preventionTip: 'Enforce schema and edge-case CI checks before production deploy.',
      aiEngine: geminiKey ? 'Gemini 2.5 Flash + ARGUS Correlator' : 'ARGUS Deterministic Forensic Core',
    };
    inc.timeline.push({ time: nowLabel(), agent: 'Forensic Agent', message: meta.cause });
    state.pipeline.forensic = 'DONE';
    bumpWf('WF-03', 'DONE');
    emit();

    if (state.requireApproval) {
      inc.status = 'AWAITING_APPROVAL';
      state.pipeline.gate = 'WAITING';
      inc.timeline.push({ time: nowLabel(), agent: 'Safety Gate', message: 'Waiting for engineer approval...' });
      emit();
      await new Promise<void>((res) => {
        approvalResolve = res;
      });
      approvalResolve = null;
    } else {
      await sleep(450);
    }

    state.pipeline.gate = 'DONE';
    inc.status = 'REMEDIATING_A';
    state.pipeline.healerA = 'RUNNING';
    bumpWf('WF-04', 'RUNNING');
    emit();

    await sleep(1500);
    if (state.sabotageArmed) {
      state.sabotageArmed = false;
      inc.sabotaged = true;
      state.pipeline.healerA = 'FAILED';
      inc.timeline.push({ time: nowLabel(), agent: 'Healer Agent', message: '❌ Strategy A FAILED — switching to Strategy B!' });
      emit();
      await sleep(700);
      inc.status = 'ADAPTING_B';
      inc.strategyUsed = 'Strategy B (Self-Adapted)';
      state.pipeline.healerB = 'RUNNING';
      bumpWf('WF-04', 'ADAPTING');
      emit();
      await sleep(900);
      inc.fixDiff = SANDBOX_DIFFS[kind].fixB;
      state.pipeline.healerB = 'DONE';
      if (kind === 'DB_LOCK') {
        state.dbMode = 'replica-failover';
        state.circuitBreaker = true;
        state.endpointHealth.primaryDb = { status: 'FAILOVER', detail: 'pg-replica-eu-west:5432' };
      }
      state.commits = [{ sha: 'f9b120c', author: 'ARGUS Healer', when: 'just now', message: `fix(argus): ${meta.b}` }, ...state.commits].slice(0, 6);
    } else {
      inc.fixDiff = SANDBOX_DIFFS[kind].fixA;
      state.pipeline.healerA = 'DONE';
      if (kind === 'DB_LOCK') state.endpointHealth.primaryDb = { status: 'HEALTHY', detail: 'pg-primary-us-east' };
    }

    activeFault = null;
    state.dbLocked = false;
    state.authHealthy = true;
    state.endpointHealth.authGateway = { status: 'HEALTHY', detail: 'kid-prod-2026-v3' };
    inc.status = 'VERIFYING';
    state.pipeline.verifier = 'RUNNING';
    emit();
    await sleep(450);

    const mttr = Number(((Date.now() - t0) / 1000).toFixed(1));
    const saved = Math.max(12000, 18900 - Math.round((mttr / 60) * 420));
    state.totalSavedUsd += saved;
    state.totalHealedCount += 1;
    inc.status = 'RESOLVED';
    inc.resolvedAt = nowLabel();
    inc.mttrSeconds = mttr;
    inc.savedUsd = saved;
    inc.slackAlert = { channel: '#sre-ops-alerts', title: `✅ ${id} Auto-Resolved in ${mttr}s`, summary: `${kind} (${inc.strategyUsed}) • Saved $${saved.toLocaleString()}` };
    inc.timeline.push({ time: nowLabel(), agent: 'Verifier Agent', message: `All 3 probes returned 200 OK. Saved $${saved.toLocaleString()}.` });
    state.pipeline = { probe: 'ACTIVE', watcher: 'WATCHING', forensic: 'DONE', gate: 'DONE', healerA: inc.sabotaged ? 'FAILED' : 'DONE', healerB: inc.sabotaged ? 'DONE' : 'IDLE', verifier: 'DONE' };
    state.incidentMemory = [{ id, kind, offendingSha: inc.forensic.offendingSha, strategyUsed: inc.strategyUsed, mttrSeconds: mttr, savedUsd: saved, resolvedAt: inc.resolvedAt }, ...state.incidentMemory].slice(0, 10);
    state.latestPostMortem = `# ARGUS Incident Post-Mortem — ${id}\n\n- **Status:** RESOLVED\n- **Remediation Strategy:** ${inc.strategyUsed}\n- **MTTR:** ${mttr}s\n- **Saved:** $${saved.toLocaleString()}\n\n## Root Cause\n${meta.cause}\n\n\`\`\`diff\n${inc.fixDiff}\n\`\`\``;
    bumpWf('WF-02', 'WATCHING');
    bumpWf('WF-04', 'DONE');
    bumpWf('WF-06', 'DONE');
    pushLog('INFO', 'Verifier Agent', `${id} RESOLVED in ${mttr}s`);
    emit();
  }

  const timer = window.setInterval(() => {
    const chkFail = activeFault !== null;
    const ordFail = activeFault === 'DB_LOCK' || activeFault === 'AUTH_CORRUPT';
    state.endpointHealth.health = { status: 200, latencyMs: 10, okCount: state.endpointHealth.health.okCount + 1, errCount: 0 };
    state.endpointHealth.orders = { status: ordFail ? (activeFault === 'DB_LOCK' ? 503 : 500) : 200, latencyMs: ordFail ? 94 : 21, okCount: state.endpointHealth.orders.okCount + (ordFail ? 0 : 1), errCount: state.endpointHealth.orders.errCount + (ordFail ? 1 : 0) };
    state.endpointHealth.checkout = { status: chkFail ? (activeFault === 'DB_LOCK' ? 503 : 500) : 200, latencyMs: chkFail ? 105 : 27, okCount: state.endpointHealth.checkout.okCount + (chkFail ? 0 : 1), errCount: state.endpointHealth.checkout.errCount + (chkFail ? 1 : 0) };
    state.metricsSeries = [...state.metricsSeries, { time: nowLabel(), latencyMs: chkFail ? 96 : 20, errorRate: chkFail ? (ordFail ? 67 : 33) : 0 }].slice(-28);
    state.trafficFeed = [{ id: `${Date.now()}-chk`, time: nowLabel(), method: 'POST', path: '/target/checkout', status: state.endpointHealth.checkout.status, latencyMs: state.endpointHealth.checkout.latencyMs, detail: chkFail ? '500/503 Incident Active' : `ORD-${orderSeq++}` }, ...state.trafficFeed].slice(0, 18);
    bumpWf('WF-01', 'RUNNING');

    if (chkFail && activeFault) {
      consecutiveErr += 1;
      if (consecutiveErr >= 2) {
        const fault = activeFault;
        consecutiveErr = 0;
        runRecovery(fault);
      }
    } else {
      consecutiveErr = 0;
    }
    emit();
  }, 1200);

  return {
    stop: () => window.clearInterval(timer),
    getSnapshot: () => structuredClone(state),
    handleAction(url: string, body?: Record<string, unknown>) {
      if (url === '/api/chaos/bad-commit') {
        activeFault = 'BAD_COMMIT';
        state.commits = [{ sha: 'c8f3a1b', author: 'DevOnCall', when: 'just now', message: 'feat(checkout): fast-path VIP promo discount lookup' }, ...state.commits].slice(0, 6);
        pushLog('WARN', 'Chaos Console', 'Deployed buggy Git commit c8f3a1b');
      } else if (url === '/api/chaos/db-lock') {
        activeFault = 'DB_LOCK';
        state.dbLocked = true;
        state.endpointHealth.primaryDb = { status: 'LOCKED', detail: 'PID 48291 deadlock' };
        pushLog('WARN', 'Chaos Console', 'Triggered Primary DB deadlock (PID 48291)');
      } else if (url === '/api/chaos/auth-corrupt') {
        activeFault = 'AUTH_CORRUPT';
        state.authHealthy = false;
        state.endpointHealth.authGateway = { status: 'CORRUPTED', detail: 'Missing jwtIssuer' };
        state.commits = [{ sha: '7e91c40', author: 'ReleaseBot', when: 'just now', message: 'chore(auth): migrate JWT env issuer mapping' }, ...state.commits].slice(0, 6);
        pushLog('WARN', 'Chaos Console', 'Committed corrupted JWT auth config');
      } else if (url === '/api/agent/sabotage') state.sabotageArmed = !state.sabotageArmed;
      else if (url === '/api/agent/approve') approvalResolve?.();
      else if (url === '/api/settings' && body) {
        if (typeof body.requireApproval === 'boolean') state.requireApproval = body.requireApproval;
        if (typeof body.geminiApiKey === 'string') {
          geminiKey = body.geminiApiKey.trim();
          state.hasGeminiKey = Boolean(geminiKey);
        }
      } else if (url === '/api/reset') {
        activeFault = null;
        state.dbLocked = false;
        state.dbMode = 'primary';
        state.circuitBreaker = false;
        state.authHealthy = true;
        state.sabotageArmed = false;
        state.activeIncident = null;
        state.endpointHealth.primaryDb = { status: 'HEALTHY', detail: 'pg-primary-us-east' };
        state.endpointHealth.authGateway = { status: 'HEALTHY', detail: 'kid-prod-2026-v3' };
        state.pipeline = createInitialSandboxSnapshot(nowLabel()).pipeline;
      } else if (url === '/api/memory/clear') state.incidentMemory = [];
      emit();
    },
    probeManual(couponCode: string | null) {
      if (activeFault) {
        return { status: activeFault === 'DB_LOCK' ? 503 : 500, body: { ok: false, error: FAULT_ERRORS[activeFault].error } };
      }
      return { status: 200, body: { ok: true, quote: { subtotal: 79, discountRate: couponCode === 'VIP20' ? 0.2 : 0, total: couponCode === 'VIP20' ? 68.26 : 85.32 }, dbMode: state.dbMode } };
    },
  };
}
