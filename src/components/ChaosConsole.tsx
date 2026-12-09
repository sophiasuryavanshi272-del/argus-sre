import React, { useState } from 'react';
import { CheckCircle2, Flame, GitCommitHorizontal, KeyRound, Lock, Play, Send, Zap } from 'lucide-react';
import { ArgusSnapshot } from '../types';

interface ChaosConsoleProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
  onChaos: (endpoint: 'bad-commit' | 'db-lock' | 'auth-corrupt') => void;
  onSabotage: () => void;
  onApprove: () => void;
  onManualProbe: (couponCode: string | null) => Promise<{ status: number; body: unknown }>;
}

const CHAOS_ACTIONS = [
  {
    endpoint: 'bad-commit' as const,
    title: '1. Deploy Bad Git Commit',
    sub: 'Commits real null-pointer bug into pricing.cjs',
    cta: 'Break',
    Icon: GitCommitHorizontal,
    auroraCls: 'border-rose-500/35 bg-gradient-to-r from-rose-950/60 to-slate-900/90 hover:border-rose-400',
    dayCls: 'border-rose-200 bg-gradient-to-r from-rose-50 to-white hover:border-rose-400',
    iconCls: 'bg-rose-500/20 text-rose-500',
    ctaCls: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white',
  },
  {
    endpoint: 'db-lock' as const,
    title: '2. Trigger Primary DB Deadlock',
    sub: 'Locks orders table (PID 48291) causing 503 timeouts',
    cta: 'Lock DB',
    Icon: Lock,
    auroraCls: 'border-amber-500/35 bg-gradient-to-r from-amber-950/50 to-slate-900/90 hover:border-amber-400',
    dayCls: 'border-amber-200 bg-gradient-to-r from-amber-50 to-white hover:border-amber-400',
    iconCls: 'bg-amber-500/20 text-amber-500',
    ctaCls: 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950',
  },
  {
    endpoint: 'auth-corrupt' as const,
    title: '3. Corrupt JWT Auth Config',
    sub: 'Commits broken issuer config into authConfig.json',
    cta: 'Corrupt',
    Icon: KeyRound,
    auroraCls: 'border-violet-500/35 bg-gradient-to-r from-violet-950/55 to-slate-900/90 hover:border-violet-400',
    dayCls: 'border-violet-200 bg-gradient-to-r from-violet-50 to-white hover:border-violet-400',
    iconCls: 'bg-violet-500/20 text-violet-500',
    ctaCls: 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white',
  },
];

export const ChaosConsole: React.FC<ChaosConsoleProps> = React.memo(
  ({ snapshot, isAurora, onChaos, onSabotage, onApprove, onManualProbe }) => {
    const [probeResult, setProbeResult] = useState<{ status: number; body: unknown } | null>(null);
    const [probing, setProbing] = useState(false);

    const sendManualProbe = async (couponCode: string | null) => {
      setProbing(true);
      try {
        setProbeResult(await onManualProbe(couponCode));
      } finally {
        setProbing(false);
      }
    };

    return (
      <div
        className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl lg:col-span-5 ${
          isAurora ? 'border-rose-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]' : 'border-rose-200/80 bg-white/95 shadow-xl shadow-slate-200/60'
        }`}
      >
        <div>
          <div className="mb-4 flex items-center gap-3">
            <div aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400 text-white shadow-lg shadow-rose-500/30">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                Judge Chaos &amp; Sabotage Console
              </h2>
              <p className={`text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                Break production live and test autonomous self-adaptation
              </p>
            </div>
          </div>

          {snapshot.activeIncident?.status === 'AWAITING_APPROVAL' && (
            <div className="mb-3 rounded-2xl border-2 border-amber-400 bg-amber-500/15 p-3.5 shadow-lg">
              <div className={`text-xs font-extrabold ${isAurora ? 'text-amber-200' : 'text-amber-900'}`}>
                Safety Gate Paused: Ready to Run {snapshot.activeIncident.forensic?.strategyA}
              </div>
              <button
                type="button"
                onClick={onApprove}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 active:scale-[0.98] transition"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Approve &amp; Execute Remediation Now
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            {CHAOS_ACTIONS.map(({ endpoint, title, sub, cta, Icon, auroraCls, dayCls, iconCls, ctaCls }) => (
              <button
                key={endpoint}
                type="button"
                onClick={() => onChaos(endpoint)}
                className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${isAurora ? auroraCls : dayCls}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`rounded-xl p-2 ${iconCls}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className={`text-xs font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>{title}</div>
                    <div className={`text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{sub}</div>
                  </div>
                </div>
                <span className={`rounded-xl px-3 py-1 text-[11px] font-extrabold shadow ${ctaCls}`}>{cta}</span>
              </button>
            ))}

            <button
              type="button"
              aria-pressed={snapshot.sabotageArmed}
              onClick={onSabotage}
              className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] ${
                snapshot.sabotageArmed
                  ? 'border-amber-300 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white shadow-[0_0_28px_rgba(245,158,11,0.45)]'
                  : isAurora
                  ? 'border-dashed border-cyan-400/50 bg-cyan-950/35 text-white hover:border-cyan-300'
                  : 'border-dashed border-indigo-400 bg-indigo-50 text-slate-900 hover:border-indigo-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`rounded-xl p-2 ${snapshot.sabotageArmed ? 'bg-white/20 text-white' : 'bg-cyan-500/20 text-cyan-500'}`}>
                  <Zap className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">
                    {snapshot.sabotageArmed ? '⚡ SABOTAGE ARMED (Strategy A Blocked!)' : '⚡ Sabotage Strategy A (Force Self-Adaptation)'}
                  </div>
                  <div className={`text-[11px] ${snapshot.sabotageArmed ? 'text-amber-50' : isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                    Forces ARGUS to adapt live into Strategy B
                  </div>
                </div>
              </div>
              <span className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${snapshot.sabotageArmed ? 'bg-white text-rose-700' : 'bg-cyan-500 text-slate-950'}`}>
                {snapshot.sabotageArmed ? 'ARMED' : 'Arm'}
              </span>
            </button>
          </div>
        </div>

        <div className={`mt-4 rounded-2xl border p-3.5 ${isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'}`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>Judge Live Request Tester</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={probing}
                onClick={() => sendManualProbe(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110"
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                Test Checkout
              </button>
              <button
                type="button"
                disabled={probing}
                onClick={() => sendManualProbe('VIP20')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${isAurora ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`}
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                With VIP20
              </button>
            </div>
          </div>
          {probeResult ? (
            <pre className={`max-h-24 overflow-auto rounded-xl p-2 font-mono text-[10px] ${probeResult.status === 200 ? 'bg-emerald-950 text-emerald-200 border border-emerald-500/30' : 'bg-rose-950 text-rose-200 border border-rose-500/40'}`}>
              {`HTTP ${probeResult.status}\n${JSON.stringify(probeResult.body, null, 2)}`}
            </pre>
          ) : (
            <p className={`text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              Fire a real checkout API request anytime to inspect raw JSON (`200 OK` vs real `500` stack trace).
            </p>
          )}
        </div>
      </div>
    );
  }
);

