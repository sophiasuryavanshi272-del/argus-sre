import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Cpu, Moon, RotateCcw, Shield, ShieldAlert, Sun } from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ChaosAndTopology } from './components/ChaosAndTopology';
import { EvidenceDeck } from './components/EvidenceDeck';
import { ArgusRadarLogo, TelemetryStrip } from './components/TelemetryStrip';
import { WorkflowGraph } from './components/WorkflowGraph';
import { createBrowserSandbox } from './services/browserFallback';
import { ArgusSnapshot } from './types';

export function App() {
  const [snapshot, setSnapshot] = useState<ArgusSnapshot | null>(null);
  const [isAurora, setIsAurora] = useState(true);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const sandboxRef = useRef<ReturnType<typeof createBrowserSandbox> | null>(null);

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
              // Ignore malformed SSE event frame
            }
          };
        }
      })
      .catch(enableSandbox);

    return () => {
      cancelled = true;
      es?.close();
      sandboxRef.current?.stop();
      sandboxRef.current = null;
    };
  }, []);

  const postAction = useCallback(async (url: string, body?: Record<string, unknown>) => {
    if (sandboxRef.current) {
      sandboxRef.current.handleAction(url, body);
      return;
    }
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }, []);

  const handleManualProbe = useCallback(async (couponCode: string | null) => {
    if (sandboxRef.current) {
      return sandboxRef.current.probeManual(couponCode);
    }
    const res = await fetch('/api/probe-manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ couponCode }),
    });
    return res.json();
  }, []);

  if (!snapshot) {
    return (
      <div className="bg-aurora-grid flex min-h-screen items-center justify-center">
        <div role="status" className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 px-6 py-4 text-sm font-bold text-cyan-200 shadow-2xl">
          Booting ARGUS Autonomous SRE Mission Control...
        </div>
      </div>
    );
  }

  const hasActiveOutage = Boolean(snapshot.activeIncident && snapshot.activeIncident.status !== 'RESOLVED');
  const isAdapting = snapshot.activeIncident?.status === 'ADAPTING_B';

  return (
    <div className={`min-h-screen pb-14 transition-colors duration-300 ${isAurora ? 'bg-aurora-grid text-slate-100' : 'bg-daylight-grid text-slate-900'}`}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-cyan-400 focus:px-4 focus:py-2 focus:text-xs focus:font-extrabold focus:text-slate-950">
        Skip to main content
      </a>

      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl ${isAurora ? 'border-white/10 bg-[#060916]/80' : 'border-indigo-200/80 bg-white/85'}`}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <ArgusRadarLogo outage={hasActiveOutage} adapting={isAdapting} />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className={`text-xl font-bold tracking-tight ${isAurora ? 'text-white' : 'text-slate-900'}`}>ARGUS</h1>
                <span className="rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-white shadow">
                  AUTONOMOUS AI SRE
                </span>
              </div>
              <p className={`text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                Self-Adapting Incident Detection • Git Forensics • Autonomous Production Healing
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={snapshot.requireApproval}
              aria-label="Toggle human approval safety gate"
              onClick={() => postAction('/api/settings', { requireApproval: !snapshot.requireApproval })}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition active:scale-95 ${
                snapshot.requireApproval
                  ? isAurora
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                    : 'border-amber-400 bg-amber-50 text-amber-900'
                  : isAurora
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-800'
              }`}
            >
              {snapshot.requireApproval ? <ShieldAlert className="h-4 w-4" aria-hidden="true" /> : <Shield className="h-4 w-4" aria-hidden="true" />}
              <span>{snapshot.requireApproval ? 'Gate: Approval Required' : 'Policy: Autonomous'}</span>
            </button>

            <button
              type="button"
              aria-label="Configure optional Gemini AI key"
              onClick={() => setShowKeyModal(true)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                snapshot.hasGeminiKey ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200' : isAurora ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              <span>{snapshot.hasGeminiKey ? 'Gemini AI Active' : 'AI Key'}</span>
            </button>

            <button
              type="button"
              aria-pressed={!isAurora}
              aria-label={isAurora ? 'Switch to Daylight theme' : 'Switch to Aurora theme'}
              onClick={() => setIsAurora((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                isAurora ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500' : 'border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-50'
              }`}
            >
              {isAurora ? <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />}
              <span>{isAurora ? 'Daylight' : 'Aurora'}</span>
            </button>

            <button
              type="button"
              aria-label="Reset baseline production state"
              onClick={() => postAction('/api/reset')}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
                isAurora ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-5 px-4 pt-5 sm:px-6">
        <TelemetryStrip snapshot={snapshot} isAurora={isAurora} />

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
                ? isAurora
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-amber-400 bg-amber-50 text-amber-900'
                : isAurora
                ? 'border-rose-500 bg-rose-500/20 text-rose-100'
                : 'border-rose-400 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 aria-hidden="true" className={`h-5 w-5 shrink-0 ${snapshot.activeIncident.status === 'RESOLVED' ? 'text-emerald-500' : 'text-rose-500 animate-spin'}`} />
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

        <EvidenceDeck snapshot={snapshot} isAurora={isAurora} onClearMemory={() => postAction('/api/memory/clear')} />
      </main>

      <ApiKeyModal open={showKeyModal} onClose={() => setShowKeyModal(false)} onSaveKey={(key) => postAction('/api/settings', { geminiApiKey: key })} />
    </div>
  );
}

export default App;
