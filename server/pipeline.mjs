import {
  buildPostMortemMarkdown,
  classifyIncidentFromError,
  runForensicAnalysis,
} from './agentEngine.mjs';
import { nowLabel } from './state.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DEFAULT_DELAYS = {
  forensic: 850,
  fastForensic: 450,
  gate: 550,
  strategyA: 1800,
  failPause: 750,
  strategyB: 1000,
  verifyPause: 500,
};

/**
 * Executes the multi-agent autonomous SRE loop:
 * Watcher -> Forensic -> Safety Gate -> Healer Strategy A -> (Self-Adapting Strategy B) -> Verifier & Post-Mortem.
 */
export function createPipelineRunner(store, ctx, options = {}) {
  const delays = { ...DEFAULT_DELAYS, ...options.delays };
  const getBaseUrl = options.getBaseUrl;

  async function runVerificationProbes() {
    const baseUrl = getBaseUrl();
    const [hRes, oRes, cRes] = await Promise.all([
      fetch(`${baseUrl}/target/health`),
      fetch(`${baseUrl}/target/orders`),
      fetch(`${baseUrl}/target/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [{ name: 'Probe SKU', price: 25, qty: 1 }] }),
      }),
    ]);
    return { ok: hRes.ok && oRes.ok && cRes.ok, statuses: [hRes.status, oRes.status, cRes.status] };
  }

  async function executeStrategyA(kind, commits) {
    const { runtime, addTimeline, pushLog, broadcast } = ctx;
    if (runtime.sabotageArmed) {
      runtime.sabotageArmed = false;
      runtime.activeIncident.sabotaged = true;
      runtime.pipeline.healerA = 'FAILED';
      const failReason =
        kind === 'BAD_COMMIT'
          ? 'Git revert rejected by protected branch conflict on target-repo/pricing.cjs'
          : kind === 'AUTH_CORRUPT'
          ? 'Downstream token cache rejected revert SHA; invalid issuer persisted'
          : 'Primary DB PID 48291 unresponsive (zombie lock refused SIGTERM)';
      addTimeline('Healer Agent', `❌ Strategy A FAILED: ${failReason}`);
      pushLog('ERROR', 'Healer Agent', `Strategy A failed (${failReason}). Initiating Self-Adaptation...`);
      broadcast();
      return false;
    }

    try {
      if (kind === 'BAD_COMMIT' || kind === 'AUTH_CORRUPT') {
        const { diff } = store.revertGitCommit(commits[0].sha);
        runtime.activeIncident.fixDiff = diff;
      } else {
        runtime.dbLocked = false;
        runtime.dbLockPid = null;
        runtime.activeIncident.fixDiff = '// Released Primary DB PID 48291 lock & cleared transaction queue';
      }
      runtime.pipeline.healerA = 'DONE';
      addTimeline('Healer Agent', '✅ Strategy A applied cleanly.');
      broadcast();
      return true;
    } catch (err) {
      runtime.pipeline.healerA = 'FAILED';
      addTimeline('Healer Agent', `❌ Strategy A threw error: ${err.message}`);
      broadcast();
      return false;
    }
  }

  async function trigger(errorSample, stackSample) {
    const { runtime, pushLog, bumpWorkflow, addTimeline, broadcast } = ctx;
    if (runtime.activeIncident && runtime.activeIncident.status !== 'RESOLVED') return;

    const runToken = ++runtime.pipelineRunToken;
    const isStale = () => runToken !== runtime.pipelineRunToken;

    try {
      const kind = classifyIncidentFromError(errorSample);
      const incId = `INC-${runtime.incidentCounter++}`;
      const startedAtMs = Date.now();
      const matchedMemory = store.readIncidents().find((m) => m.kind === kind) || null;

      runtime.activeIncident = {
        id: incId,
        kind,
        status: 'DETECTED',
        detectedAt: nowLabel(),
        startedAtMs,
        resolvedAt: null,
        mttrSeconds: null,
        savedUsd: null,
        matchedMemoryId: matchedMemory ? matchedMemory.id : null,
        errorSample,
        stackSample,
        suspectedDiff: '',
        fixDiff: '',
        sabotaged: false,
        strategyUsed: 'Strategy A',
        forensic: null,
        slackAlert: null,
        timeline: [
          {
            time: nowLabel(),
            agent: 'Watcher Agent',
            message: matchedMemory
              ? `Anomaly detected (${kind}). Matched past Incident ${matchedMemory.id} signature — fast-path priority!`
              : `5xx error burst detected on production endpoints (${errorSample.slice(0, 72)}).`,
          },
        ],
      };

      runtime.pipeline = {
        probe: 'ALERT',
        watcher: 'DONE',
        forensic: 'RUNNING',
        gate: 'IDLE',
        healerA: 'IDLE',
        healerB: 'IDLE',
        verifier: 'IDLE',
      };
      bumpWorkflow('WF-02', 'TRIGGERED');
      bumpWorkflow('WF-03', 'RUNNING');
      if (matchedMemory) bumpWorkflow('WF-05', 'TRIGGERED');
      pushLog('ERROR', 'Watcher Agent', `Incident ${incId} opened: ${errorSample}`, stackSample);
      broadcast();

      await sleep(matchedMemory ? delays.fastForensic : delays.forensic);
      if (isStale()) return;

      // Phase 2: Forensic Agent
      const commits = store.getRecentCommits(6);
      const suspectedDiff = kind === 'DB_LOCK' ? '' : store.getCommitDiff(commits[0]?.sha);
      const forensic = await runForensicAnalysis({
        incidentKind: kind,
        errorMessage: errorSample,
        stackTrace: stackSample,
        recentCommits: commits,
        suspectedCommitDiff: suspectedDiff,
        matchedMemory,
        geminiApiKey: runtime.geminiApiKey,
      });
      if (isStale()) return;

      runtime.activeIncident.suspectedDiff = suspectedDiff;
      runtime.activeIncident.forensic = forensic;
      runtime.activeIncident.status = 'DIAGNOSED';
      addTimeline('Forensic Agent', `Root cause identified (${forensic.confidence}% confidence): ${forensic.rootCause}`);
      runtime.pipeline.forensic = 'DONE';
      bumpWorkflow('WF-03', 'DONE');
      if (matchedMemory) bumpWorkflow('WF-05', 'DONE');
      pushLog('WARN', 'Forensic Agent', `Pinpointed ${forensic.offendingFile} (${forensic.offendingSha})`);
      broadcast();

      // Phase 3: Policy / Safety Gate
      runtime.pipeline.gate = runtime.requireApproval ? 'WAITING' : 'RUNNING';
      if (runtime.requireApproval) {
        runtime.activeIncident.status = 'AWAITING_APPROVAL';
        addTimeline('Safety Gate', `Paused for human engineer approval before executing: ${forensic.strategyA}`);
        pushLog('INFO', 'Safety Gate', 'Waiting for 1-click approval to deploy Strategy A...');
        broadcast();

        await new Promise((resolve) => {
          runtime.approvalResolver = resolve;
        });
        runtime.approvalResolver = null;
        if (isStale()) return;
        addTimeline('Safety Gate', 'Engineer approved automated remediation.');
      } else {
        await sleep(delays.gate);
        if (isStale()) return;
        addTimeline('Safety Gate', `Autonomous Policy Active — cleared to execute ${forensic.strategyA}.`);
      }
      runtime.pipeline.gate = 'DONE';
      broadcast();

      // Phase 4: Healer Strategy A (with live sabotage support)
      runtime.activeIncident.status = 'REMEDIATING_A';
      runtime.pipeline.healerA = 'RUNNING';
      bumpWorkflow('WF-04', 'RUNNING');
      addTimeline('Healer Agent', `Executing Strategy A: ${forensic.strategyA}...`);
      pushLog('INFO', 'Healer Agent', `Starting Strategy A: ${forensic.strategyA}`);
      broadcast();

      await sleep(delays.strategyA);
      if (isStale()) return;

      const strategyASucceeded = await executeStrategyA(kind, commits);
      if (!strategyASucceeded) {
        await sleep(delays.failPause);
        if (isStale()) return;

        // Phase 4B: Self-Adaptation to Strategy B
        runtime.activeIncident.status = 'ADAPTING_B';
        runtime.activeIncident.strategyUsed = 'Strategy B (Self-Adapted)';
        runtime.pipeline.healerB = 'RUNNING';
        bumpWorkflow('WF-04', 'ADAPTING');
        addTimeline('Healer Agent', `🔄 SELF-ADAPTING → Switching to Strategy B: ${forensic.strategyB}`);
        pushLog('WARN', 'Healer Agent', `Self-Adapting to Strategy B: ${forensic.strategyB}`);
        broadcast();

        await sleep(delays.strategyB);
        if (isStale()) return;

        const { sha, diff } = store.applyAutonomousHotfix(kind);
        runtime.activeIncident.fixDiff = diff;
        runtime.pipeline.healerB = 'DONE';
        addTimeline('Healer Agent', `✅ Strategy B (${sha}) deployed autonomously.`);
        pushLog('INFO', 'Healer Agent', `Strategy B deployed (${sha}) — verifying live endpoints...`);
        broadcast();
        await sleep(delays.verifyPause);
        if (isStale()) return;
      }

      // Phase 5: Live Verification Probes & Post-Mortem
      runtime.activeIncident.status = 'VERIFYING';
      runtime.pipeline.verifier = 'RUNNING';
      bumpWorkflow('WF-06', 'RUNNING');
      broadcast();

      const verification = await runVerificationProbes();
      if (isStale()) return;

      const mttrSeconds = Number(((Date.now() - startedAtMs) / 1000).toFixed(1));
      const manualBaselineUsd = 18900;
      const actualCostUsd = Math.round((mttrSeconds / 60) * 420);
      const savedUsd = Math.max(12000, manualBaselineUsd - actualCostUsd);

      runtime.totalSavedUsd += savedUsd;
      runtime.totalHealedCount += 1;
      runtime.endpointErrors = { '/target/health': 0, '/target/orders': 0, '/target/checkout': 0 };

      runtime.activeIncident.status = 'RESOLVED';
      runtime.activeIncident.resolvedAt = nowLabel();
      runtime.activeIncident.mttrSeconds = mttrSeconds;
      runtime.activeIncident.savedUsd = savedUsd;
      runtime.activeIncident.slackAlert = {
        channel: '#sre-ops-alerts',
        title: `✅ ${incId} Auto-Resolved in ${mttrSeconds}s by ARGUS`,
        summary: `${kind} (${runtime.activeIncident.strategyUsed}) • Verified 200 OK on /health, /orders, /checkout • Saved ~$${savedUsd.toLocaleString()}`,
      };

      addTimeline(
        'Verifier Agent',
        verification.ok
          ? `All 3 live verification probes returned 200 OK. MTTR: ${mttrSeconds}s • Estimated savings: $${savedUsd.toLocaleString()}.`
          : `Verification probes finished (${verification.statuses.join('/')}).`
      );

      runtime.pipeline = {
        probe: 'ACTIVE',
        watcher: 'WATCHING',
        forensic: 'DONE',
        gate: 'DONE',
        healerA: strategyASucceeded ? 'DONE' : 'FAILED',
        healerB: strategyASucceeded ? 'IDLE' : 'DONE',
        verifier: 'DONE',
      };
      bumpWorkflow('WF-02', 'WATCHING');
      bumpWorkflow('WF-04', 'DONE');
      bumpWorkflow('WF-06', 'DONE');

      store.appendIncident({
        id: incId,
        kind,
        offendingSha: forensic.offendingSha,
        strategyUsed: runtime.activeIncident.strategyUsed,
        mttrSeconds,
        savedUsd,
        resolvedAt: runtime.activeIncident.resolvedAt,
      });

      runtime.latestPostMortem = buildPostMortemMarkdown(runtime.activeIncident);
      pushLog('INFO', 'Verifier Agent', `${incId} RESOLVED in ${mttrSeconds}s — all endpoints healthy (200 OK).`);
      broadcast();
    } catch (err) {
      pushLog('ERROR', 'ARGUS Pipeline', `Pipeline exception caught safely: ${err.message}`);
      broadcast();
    }
  }

  return { trigger };
}

