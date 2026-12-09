import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  KeyRound,
  Moon,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { ChaosAndTopology } from './components/ChaosAndTopology';
import { EvidenceDeck } from './components/EvidenceDeck';
import { WorkflowGraph } from './components/WorkflowGraph';
import { createBrowserSandbox } from './services/browserFallback';
import { ArgusSnapshot } from './types';

function ArgusRadarLogo({ outage, adapting }: { outage: boolean; adapting: boolean }) {
  const accent = adapting ? '#F59E0B' : outage ? '#F43F5E' : '#22D3EE';
  return (
    <div
      aria-hidden="true"
      className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-slate-950 shadow-lg"
    >
      <svg viewBox="0 0 48 48" className="h-10 w-10">
        <circle cx="24" cy="24" r="19" fill="none" stroke={accent} strokeOpacity="0.25" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="12" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1.5" />
        <g style={{ transformOrigin: '24px 24px' }} className="animate-radar-spin">
          <path d="M24 24 L24 5 A19 19 0 0 1 40 14 Z" fill={accent} fillOpacity="0.28" />
          <line x1="24" y1="24" x2="24" y2="5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle cx="24" cy="24" r="4" fill={accent} />
      </svg>
    </div>
  );
}

export function App() {
  const [snapshot, setSnapshot] = useState<ArgusSnapshot | null>(null);
  const [isAurora, setIsAurora] = useState(true);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const sandboxRef = useRef<ReturnType<typeof createBrowserSandbox> | null>(null);

  useEffect(() => {
    if (!showKeyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowKeyModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showKeyModal]);

  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;

    const enableSandbox = () => {
      if (cancelled || sandboxRef.current) return;
      const sb = createBrowserSandbox((snap) => {
        if (!cancelled) setSnapshot(snap);
      });
      sandboxRef.current = sb;
      setSnapshot(sb.getSnapshot());
    };

    fetch('/api/state')
      .then(async (r) => {
        if (!r.ok) throw new Error('Backend unavailable');
        const data = (await r.json()) as ArgusSnapshot;
        if (!data || !Array.isArray(data.workflows)) throw new Error('Invalid state payload');
        if (!cancelled) setSnapshot(data);

        if (typeof EventSource !== 'undefined') {
          es = new EventSource('/api/stream');
          es.onmessage = (ev) => {
            try {
              setSnapshot(JSON.parse(ev.data));
            } catch {
              // ignore parse errors
            }
          };
        }
      })
      .catch(() => {
        enableSandbox();
      });

    return () => {
      cancelled = true;
      es?.close();
      sandboxRef.current?.stop();
      sandboxRef.current = null;
    };
  }, []);

  const postAction = async (url: string, body?: Record<string, unknown>) => {
    if (sandboxRef.current) {
      sandboxRef.current.handleAction(url, body);
      return;
    }
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  };

  const handleManualProbe = async (couponCode: string | null) => {
    if (sandboxRef.current) {
      return sandboxRef.current.probeManual(couponCode);
    }
    const res = await fetch('/api/probe-manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ couponCode }),
    });
    return res.json();
  };

  if (!snapshot) {
    return (
      <div className="bg-aurora-grid flex min-h-screen items-center justify-center">
        <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 px-6 py-4 text-sm font-bold text-cyan-200 shadow-2xl">
          Booting ARGUS Autonomous SRE Mission Control...
        </div>
      </div>
    );
  }

  const hasActiveOutage = Boolean(snapshot.activeIncident && snapshot.activeIncident.status !== 'RESOLVED');
  const isAdapting = snapshot.activeIncident?.status === 'ADAPTING_B';
  const latestMttr = snapshot.activeIncident?.mttrSeconds
    ? `${snapshot.activeIncident.mttrSeconds}s`
    : '< 8s target';

  return (
    <div
      className={`min-h-screen pb-14 transition-colors duration-300 ${
        isAurora ? 'bg-aurora-grid text-slate-100' : 'bg-daylight-grid text-slate-900'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-slate-950"
      >
        Skip to main content
      </a>

      {/* Sleek Single-Line Glass Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-xl ${
          isAurora ? 'border-white/10 bg-[#060916]/80' : 'border-indigo-200/80 bg-white/80'
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <ArgusRadarLogo outage={hasActiveOutage} adapting={isAdapting} />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className={`text-xl font-bold tracking-tight ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                  ARGUS
                </h1>
                <span className="rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white shadow">
                  AUTONOMOUS AI SRE
                </span>
              </div>
              <p className={`text-xs ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                Self-Adapting Incident Detection • Git Forensics • Autonomous Production Healing
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={snapshot.requireApproval}
              aria-label="Toggle human approval safety gate"
              onClick={() =>
                postAction('/api/settings', { requireApproval: !snapshot.requireApproval })
              }
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition active:scale-95 ${
                snapshot.requireApproval
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {snapshot.requireApproval ? (
                <>
                  <ShieldAlert className="h-4 w-4" />
                  <span>Gate: Approval Required</span>
                </>
              ) : (
                <>
                  <Shield className="h-4 w-4" />
                  <span>Policy: Autonomous</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                snapshot.hasGeminiKey
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : isAurora
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
              <span>{snapshot.hasGeminiKey ? 'Gemini AI Active' : 'AI Key'}</span>
            </button>

            <button
              type="button"
              aria-pressed={!isAurora}
              aria-label={isAurora ? 'Switch to Daylight theme' : 'Switch to Aurora theme'}
              onClick={() => setIsAurora((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                isAurora
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                  : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50'
              }`}
              title="Switch Theme"
            >
              {isAurora ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" />}
              <span>{isAurora ? 'Daylight' : 'Aurora'}</span>
            </button>

            <button
              type="button"
              onClick={() => postAction('/api/reset')}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                isAurora
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        {/* 4-Card Luminous Bento Telemetry Strip */}
        <section aria-label="Key telemetry metrics" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div
            className={`relative overflow-hidden rounded-2xl border p-4 backdrop-blur-md ${
              hasActiveOutage
                ? isAurora
                  ? 'border-rose-500/60 bg-gradient-to-br from-rose-950/80 to-slate-900 text-white'
                  : 'border-rose-300 bg-rose-50 text-slate-900 shadow-md'
                : isAurora
                ? 'border-emerald-500/35 bg-gradient-to-br from-emerald-950/50 via-slate-900/90 to-slate-950 text-white'
                : 'border-emerald-200 bg-white/95 text-slate-900 shadow-md'
            }`}
          >
            <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              <span>System Posture</span>
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${hasActiveOutage ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'}`} />
            </div>
            <div className={`mt-1.5 text-xl font-bold ${hasActiveOutage ? (isAurora ? 'text-rose-300' : 'text-rose-700') : (isAurora ? 'text-emerald-400' : 'text-emerald-700')}`}>
              {isAdapting ? 'Self-Adapting' : hasActiveOutage ? 'Outage Active' : '200 OK Healthy'}
            </div>
            <div className={`mt-1 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              DB: {snapshot.dbMode} • Auth: {snapshot.authHealthy ? 'Valid' : 'Broken'}
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 backdrop-blur-md ${
              isAurora
                ? 'border-cyan-500/30 bg-gradient-to-br from-cyan-950/45 via-slate-900/90 to-slate-950 text-white'
                : 'border-cyan-200 bg-white/95 text-slate-900 shadow-md'
            }`}
          >
            <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              <span>Revenue Protected</span>
              <DollarSign aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-cyan-400' : 'text-cyan-700'}`} />
            </div>
            <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-cyan-400' : 'text-cyan-700'}`}>
              ${snapshot.totalSavedUsd.toLocaleString()}
            </div>
            <div className={`mt-1 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>Saved vs 45m 2 AM manual triage</div>
          </div>

          <div
            className={`rounded-2xl border p-4 backdrop-blur-md ${
              isAurora
                ? 'border-indigo-500/30 bg-gradient-to-br from-indigo-950/50 via-slate-900/90 to-slate-950 text-white'
                : 'border-indigo-200 bg-white/95 text-slate-900 shadow-md'
            }`}
          >
            <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              <span>Recovery Speed (MTTR)</span>
              <Clock aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-indigo-400' : 'text-indigo-700'}`} />
            </div>
            <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-indigo-400' : 'text-indigo-700'}`}>{latestMttr}</div>
            <div className={`mt-1 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>Industry manual avg: 45m 00s</div>
          </div>

          <div
            className={`rounded-2xl border p-4 backdrop-blur-md ${
              isAurora
                ? 'border-violet-500/30 bg-gradient-to-br from-violet-950/50 via-slate-900/90 to-slate-950 text-white'
                : 'border-violet-200 bg-white/95 text-slate-900 shadow-md'
            }`}
          >
            <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              <span>Incidents Auto-Healed</span>
              <Activity aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-violet-400' : 'text-violet-700'}`} />
            </div>
            <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-violet-400' : 'text-violet-700'}`}>
              {snapshot.totalHealedCount}
            </div>
            <div className={`mt-1 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              {snapshot.incidentMemory.length} patterns learned in memory
            </div>
          </div>
        </section>

        {/* Live Incident Banner */}
        {snapshot.activeIncident && (
          <div
            role="status"
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-5 py-3 shadow-lg ${
              snapshot.activeIncident.status === 'RESOLVED'
                ? isAurora
                  ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-100'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : isAdapting
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-rose-500 bg-rose-500/20 text-rose-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <CheckCircle2
                className={`h-5 w-5 shrink-0 ${
                  snapshot.activeIncident.status === 'RESOLVED' ? 'text-emerald-400' : 'text-rose-400 animate-spin'
                }`}
              />
              <div className="text-xs sm:text-sm font-bold">
                {snapshot.activeIncident.status === 'RESOLVED'
                  ? `✅ ${snapshot.activeIncident.id} RESOLVED autonomously in ${snapshot.activeIncident.mttrSeconds}s via ${snapshot.activeIncident.strategyUsed} — Protected ~$${snapshot.activeIncident.savedUsd?.toLocaleString()}`
                  : `🚨 ${snapshot.activeIncident.id} LIVE (${snapshot.activeIncident.status.replace('_', ' ')}): ${snapshot.activeIncident.errorSample}`}
              </div>
            </div>
            {snapshot.activeIncident.mttrSeconds && (
              <span className="rounded-full bg-emerald-500 px-3 py-1 font-mono text-xs font-extrabold text-slate-950">
                MTTR: {snapshot.activeIncident.mttrSeconds}s
              </span>
            )}
          </div>
        )}

        <WorkflowGraph snapshot={snapshot} isAurora={isAurora} />

        <ChaosAndTopology
          snapshot={snapshot}
          isAurora={isAurora}
          onChaos={(ep) => postAction(`/api/chaos/${ep}`)}
          onSabotage={() => postAction('/api/agent/sabotage')}
          onApprove={() => postAction('/api/agent/approve')}
          onManualProbe={handleManualProbe}
        />

        <EvidenceDeck
          snapshot={snapshot}
          isAurora={isAurora}
          onClearMemory={() => postAction('/api/memory/clear')}
        />
      </main>

      {/* Optional Gemini Key Modal */}
      {showKeyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gemini-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div id="gemini-modal-title" className="flex items-center gap-2 text-base font-bold text-white">
                <KeyRound className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <span>Gemini Forensic Engine (Optional)</span>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowKeyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-3 text-xs leading-relaxed text-slate-300">
              ARGUS already works 100% locally with real Git diffs and deterministic forensics. Paste a free Google Gemini API key from{' '}
              <span className="font-bold text-cyan-300">aistudio.google.com</span> to also enable live LLM reasoning on every incident.
            </p>
            <label htmlFor="gemini-key-input" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Gemini API Key
            </label>
            <input
              id="gemini-key-input"
              type="password"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
              placeholder="AIza..."
              className="mb-4 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await postAction('/api/settings', { geminiApiKey: '' });
                  setApiKeyDraft('');
                  setShowKeyModal(false);
                }}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Use Local Core
              </button>
              <button
                type="button"
                onClick={async () => {
                  await postAction('/api/settings', { geminiApiKey: apiKeyDraft });
                  setShowKeyModal(false);
                }}
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2 text-xs font-bold text-white"
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
