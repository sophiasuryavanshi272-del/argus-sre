import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Flame,
  GitCommitHorizontal,
  KeyRound,
  Lock,
  Play,
  Send,
  ShieldAlert,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { ArgusSnapshot, MetricPoint } from '../types';

interface ChaosAndTopologyProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
  onChaos: (endpoint: 'bad-commit' | 'db-lock' | 'auth-corrupt') => void;
  onSabotage: () => void;
  onApprove: () => void;
  onManualProbe: (couponCode: string | null) => Promise<{ status: number; body: unknown }>;
}

function GlowSparkline({
  points,
  accessor,
  stroke,
  gradId,
  maxVal,
  isAurora,
}: {
  points: MetricPoint[];
  accessor: (p: MetricPoint) => number;
  stroke: string;
  gradId: string;
  maxVal: number;
  isAurora: boolean;
}) {
  if (points.length < 2) {
    return (
      <div className="flex h-20 items-center justify-center text-xs text-slate-400">
        Collecting live probes...
      </div>
    );
  }

  const w = 300;
  const h = 68;
  const coords = points.map((pt, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * (w - 8) + 4;
    const val = Math.min(Math.max(accessor(pt), 0), maxVal);
    const y = h - (val / maxVal) * (h - 14) - 6;
    return [x, y] as const;
  });

  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1][0].toFixed(1)} ${h} L ${coords[0][0].toFixed(1)} ${h} Z`;
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} className="h-20 w-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.38" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={h * 0.33} x2={w} y2={h * 0.33} stroke={isAurora ? '#1E293B' : '#E2E8F0'} strokeDasharray="4 4" />
      <line x1="0" y1={h * 0.66} x2={w} y2={h * 0.66} stroke={isAurora ? '#1E293B' : '#E2E8F0'} strokeDasharray="4 4" />
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="4.5" fill={stroke} />
      <circle cx={lastX} cy={lastY} r="9" fill={stroke} opacity="0.25" />
    </svg>
  );
}

export const ChaosAndTopology: React.FC<ChaosAndTopologyProps> = React.memo(({
  snapshot,
  isAurora,
  onChaos,
  onSabotage,
  onApprove,
  onManualProbe,
}) => {
  const [probeResult, setProbeResult] = useState<{ status: number; body: unknown } | null>(null);
  const [probing, setProbing] = useState(false);

  const { endpointHealth, activeIncident, metricsSeries } = snapshot;
  const latestLatency = metricsSeries[metricsSeries.length - 1]?.latencyMs ?? 18;
  const latestErrRate = metricsSeries[metricsSeries.length - 1]?.errorRate ?? 0;

  const healthOk = endpointHealth.health.status === 200;
  const ordersOk = endpointHealth.orders.status === 200;
  const checkoutOk = endpointHealth.checkout.status === 200;
  const dbOk = endpointHealth.primaryDb.status !== 'LOCKED';
  const dbFailover = endpointHealth.primaryDb.status === 'FAILOVER';
  const authOk = endpointHealth.authGateway.status === 'HEALTHY';

  const sendManualProbe = async (couponCode: string | null) => {
    setProbing(true);
    try {
      const json = await onManualProbe(couponCode);
      setProbeResult(json);
    } finally {
      setProbing(false);
    }
  };

  return (
    <section aria-label="Chaos Engineering and Service Topology" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left 5 cols: Judge Chaos & Sabotage Deck */}
      <div
        className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl lg:col-span-5 ${
          isAurora
            ? 'border-rose-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]'
            : 'border-rose-200/80 bg-white/90 shadow-xl shadow-slate-200/60'
        }`}
      >
        <div>
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400 text-white shadow-lg shadow-rose-500/30">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                Judge Chaos &amp; Sabotage Console
              </h2>
              <p className={`text-xs ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                Break production live and test autonomous self-adaptation
              </p>
            </div>
          </div>

          {activeIncident?.status === 'AWAITING_APPROVAL' && (
            <div className="mb-3 rounded-2xl border-2 border-amber-400 bg-amber-500/15 p-3.5 shadow-lg">
              <div className={`text-xs font-extrabold ${isAurora ? 'text-amber-200' : 'text-amber-900'}`}>
                Safety Gate Paused: Ready to Run {activeIncident.forensic?.strategyA}
              </div>
              <button
                type="button"
                onClick={onApprove}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow hover:brightness-110 active:scale-[0.98] transition"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve &amp; Execute Remediation Now
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onChaos('bad-commit')}
              className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                isAurora
                  ? 'border-rose-500/35 bg-gradient-to-r from-rose-950/60 to-slate-900/90 hover:border-rose-400 hover:shadow-[0_0_20px_rgba(244,63,94,0.2)]'
                  : 'border-rose-200 bg-gradient-to-r from-rose-50 to-white hover:border-rose-400 hover:shadow-md'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-rose-500/20 p-2 text-rose-400">
                  <GitCommitHorizontal className="h-4 w-4" />
                </div>
                <div>
                  <div className={`text-xs font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                    1. Deploy Bad Git Commit
                  </div>
                  <div className={`text-[11px] ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                    Commits real null-pointer bug into pricing.cjs
                  </div>
                </div>
              </div>
              <span className="rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-3 py-1 text-[11px] font-extrabold text-white shadow">
                Break
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChaos('db-lock')}
              className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                isAurora
                  ? 'border-amber-500/35 bg-gradient-to-r from-amber-950/50 to-slate-900/90 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                  : 'border-amber-200 bg-gradient-to-r from-amber-50 to-white hover:border-amber-400 hover:shadow-md'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-amber-500/20 p-2 text-amber-400">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <div className={`text-xs font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                    2. Trigger Primary DB Deadlock
                  </div>
                  <div className={`text-[11px] ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                    Locks orders table (PID 48291) causing 503 timeouts
                  </div>
                </div>
              </div>
              <span className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow">
                Lock DB
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChaos('auth-corrupt')}
              className={`group flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${
                isAurora
                  ? 'border-violet-500/35 bg-gradient-to-r from-violet-950/55 to-slate-900/90 hover:border-violet-400 hover:shadow-[0_0_20px_rgba(139,92,246,0.2)]'
                  : 'border-violet-200 bg-gradient-to-r from-violet-50 to-white hover:border-violet-400 hover:shadow-md'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-violet-500/20 p-2 text-violet-400">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <div className={`text-xs font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                    3. Corrupt JWT Auth Config
                  </div>
                  <div className={`text-[11px] ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                    Commits broken issuer config into authConfig.json
                  </div>
                </div>
              </div>
              <span className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1 text-[11px] font-extrabold text-white shadow">
                Corrupt
              </span>
            </button>

            {/* Secret Weapon: Sabotage Recovery */}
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
                <div className={`rounded-xl p-2 ${snapshot.sabotageArmed ? 'bg-white/20 text-white' : 'bg-cyan-500/20 text-cyan-400'}`}>
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold">
                    {snapshot.sabotageArmed
                      ? '⚡ SABOTAGE ARMED (Strategy A Blocked!)'
                      : '⚡ Sabotage Strategy A (Force Self-Adaptation)'}
                  </div>
                  <div className={`text-[11px] ${snapshot.sabotageArmed ? 'text-amber-50' : isAurora ? 'text-slate-400' : 'text-slate-600'}`}>
                    Forces ARGUS to adapt live into Strategy B
                  </div>
                </div>
              </div>
              <span
                className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${
                  snapshot.sabotageArmed ? 'bg-white text-rose-600' : 'bg-cyan-500 text-slate-950'
                }`}
              >
                {snapshot.sabotageArmed ? 'ARMED' : 'Arm'}
              </span>
            </button>
          </div>
        </div>

        {/* Manual Test Request Inspector */}
        <div
          className={`mt-4 rounded-2xl border p-3.5 ${
            isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-700'}`}>
              Judge Live Request Tester
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={probing}
                onClick={() => sendManualProbe(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110"
              >
                <Send className="h-3 w-3" />
                Test Checkout
              </button>
              <button
                type="button"
                disabled={probing}
                onClick={() => sendManualProbe('VIP20')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                  isAurora
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Play className="h-3 w-3" />
                With VIP20
              </button>
            </div>
          </div>
          {probeResult ? (
            <pre
              className={`max-h-24 overflow-auto rounded-xl p-2 font-mono text-[10px] ${
                probeResult.status === 200
                  ? 'bg-emerald-950 text-emerald-200 border border-emerald-500/30'
                  : 'bg-rose-950 text-rose-200 border border-rose-500/40'
              }`}
            >
              {`HTTP ${probeResult.status}\n${JSON.stringify(probeResult.body, null, 2)}`}
            </pre>
          ) : (
            <p className={`text-[11px] ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
              Fire a real checkout API request anytime to inspect raw JSON (`200 OK` vs real `500` stack trace).
            </p>
          )}
        </div>
      </div>

      {/* Right 7 cols: Live Interactive SVG Service Topology + Area Sparklines */}
      <div
        className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl lg:col-span-7 ${
          isAurora
            ? 'border-cyan-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]'
            : 'border-cyan-200/80 bg-white/90 shadow-xl shadow-slate-200/60'
        }`}
      >
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <h2 className={`text-base sm:text-lg font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                  Live Service Architecture &amp; Blast-Radius Map
                </h2>
                <p className={`text-xs ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                  Real-time dependency beams highlight exact outage blast radius &amp; DB failover paths
                </p>
              </div>
            </div>
          </div>

          {/* Connected SVG Architecture Map */}
          <div
            className={`relative overflow-x-auto rounded-2xl border p-3.5 ${
              isAurora ? 'border-slate-800 bg-[#050814]/90' : 'border-slate-200 bg-slate-50/90'
            }`}
          >
            <div className="relative min-w-[540px] h-[212px]">
              <svg aria-hidden="true" viewBox="0 0 640 212" className="pointer-events-none absolute inset-0 h-full w-full">
                {/* Edge Gateway -> 3 Endpoints */}
                <path
                  d="M 105 106 C 165 106, 165 36, 220 36"
                  fill="none"
                  stroke={healthOk ? '#10B981' : '#F43F5E'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />
                <path
                  d="M 105 106 L 220 106"
                  fill="none"
                  stroke={ordersOk ? '#10B981' : '#F43F5E'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />
                <path
                  d="M 105 106 C 165 106, 165 176, 220 176"
                  fill="none"
                  stroke={checkoutOk ? '#10B981' : '#F43F5E'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />

                {/* Endpoints -> Auth & DB */}
                <path
                  d="M 395 106 C 430 106, 430 56, 465 56"
                  fill="none"
                  stroke={authOk ? '#22D3EE' : '#F43F5E'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />
                <path
                  d="M 395 176 C 430 176, 430 56, 465 56"
                  fill="none"
                  stroke={authOk ? '#22D3EE' : '#F43F5E'}
                  strokeWidth="2.2"
                  className="animate-flow-dash"
                  opacity="0.7"
                />
                <path
                  d="M 395 106 C 430 106, 430 156, 465 156"
                  fill="none"
                  stroke={!dbOk ? '#F43F5E' : dbFailover ? '#F59E0B' : '#10B981'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />
                <path
                  d="M 395 176 C 430 176, 430 156, 465 156"
                  fill="none"
                  stroke={!dbOk ? '#F43F5E' : dbFailover ? '#F59E0B' : '#10B981'}
                  strokeWidth="2.5"
                  className="animate-flow-dash"
                />
              </svg>

              {/* Node: Traffic Gateway */}
              <div
                style={{ left: '8px', top: '68px', width: '98px' }}
                className={`absolute rounded-2xl border p-2.5 text-center ${
                  isAurora ? 'border-cyan-500/40 bg-slate-900 text-white' : 'border-indigo-300 bg-white text-slate-900'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase text-cyan-400">Canary Edge</div>
                <div className="mt-1 font-mono text-xs font-bold">HTTP Router</div>
                <div className="mt-1 text-[10px] text-emerald-400 font-semibold">1.2s / tick</div>
              </div>

              {/* 3 Endpoint Nodes */}
              {[
                {
                  top: '10px',
                  name: '/target/health',
                  ok: healthOk,
                  badge: `${endpointHealth.health.status} OK`,
                  meta: `${endpointHealth.health.latencyMs}ms`,
                },
                {
                  top: '80px',
                  name: '/target/orders',
                  ok: ordersOk,
                  badge: ordersOk ? '200 OK' : `${endpointHealth.orders.status} ERR`,
                  meta: `${endpointHealth.orders.latencyMs}ms • ${endpointHealth.orders.errCount} err`,
                },
                {
                  top: '150px',
                  name: '/target/checkout',
                  ok: checkoutOk,
                  badge: checkoutOk ? '200 OK' : `${endpointHealth.checkout.status} ERR`,
                  meta: `${endpointHealth.checkout.latencyMs}ms • ${endpointHealth.checkout.errCount} err`,
                },
              ].map((ep) => (
                <div
                  key={ep.name}
                  style={{ left: '220px', top: ep.top, width: '175px' }}
                  className={`absolute flex items-center justify-between rounded-xl border-2 px-3 py-2 transition ${
                    !ep.ok
                      ? isAurora
                        ? 'border-rose-500 bg-rose-950/90 text-white shadow-[0_0_18px_rgba(244,63,94,0.35)]'
                        : 'border-rose-500 bg-rose-50 text-slate-900'
                      : isAurora
                      ? 'border-emerald-500/40 bg-slate-900/95 text-white'
                      : 'border-emerald-300 bg-white text-slate-900'
                  }`}
                >
                  <div>
                    <div className="font-mono text-[11px] font-bold">{ep.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{ep.meta}</div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      !ep.ok ? 'bg-rose-600 text-white animate-pulse' : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {ep.badge}
                  </span>
                </div>
              ))}

              {/* Downstream Auth Vault */}
              <div
                style={{ left: '465px', top: '20px', width: '165px' }}
                className={`absolute rounded-2xl border-2 p-2.5 transition ${
                  !authOk
                    ? 'border-rose-500 bg-rose-950/90 text-white shadow-[0_0_18px_rgba(244,63,94,0.35)]'
                    : isAurora
                    ? 'border-cyan-500/40 bg-slate-900/95 text-white'
                    : 'border-cyan-300 bg-white text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold">JWT Auth Vault</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${authOk ? 'bg-cyan-500 text-slate-950' : 'bg-rose-600 text-white'}`}>
                    {endpointHealth.authGateway.status}
                  </span>
                </div>
                <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                  {endpointHealth.authGateway.detail}
                </div>
              </div>

              {/* Downstream PostgreSQL Pool */}
              <div
                style={{ left: '465px', top: '122px', width: '165px' }}
                className={`absolute rounded-2xl border-2 p-2.5 transition ${
                  !dbOk
                    ? 'border-rose-500 bg-rose-950/90 text-white shadow-[0_0_18px_rgba(244,63,94,0.35)]'
                    : dbFailover
                    ? 'border-amber-400 bg-amber-950/80 text-white shadow-[0_0_18px_rgba(245,158,11,0.3)]'
                    : isAurora
                    ? 'border-emerald-500/40 bg-slate-900/95 text-white'
                    : 'border-emerald-300 bg-white text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold">PostgreSQL Pool</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                      !dbOk
                        ? 'bg-rose-600 text-white animate-pulse'
                        : dbFailover
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {endpointHealth.primaryDb.status}
                  </span>
                </div>
                <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                  {endpointHealth.primaryDb.detail}
                </div>
                <div className="mt-0.5 font-mono text-[9px] text-cyan-400">
                  {snapshot.circuitBreaker ? 'Circuit Breaker: ON' : `Mode: ${snapshot.dbMode}`}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Live Telemetry Area Sparklines */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div
            className={`rounded-2xl border p-3.5 ${
              isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50/90'
            }`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-700'}`}>
                <TrendingUp className="h-4 w-4 text-cyan-400" />
                Live Response Latency
              </span>
              <span className="font-mono text-sm font-extrabold text-cyan-400">{latestLatency} ms</span>
            </div>
            <GlowSparkline
              points={metricsSeries}
              accessor={(p) => p.latencyMs}
              stroke="#22D3EE"
              gradId="latGrad"
              maxVal={140}
              isAurora={isAurora}
            />
          </div>

          <div
            className={`rounded-2xl border p-3.5 ${
              isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50/90'
            }`}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-700'}`}>
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                Live 5xx Error Spike Rate
              </span>
              <span
                className={`font-mono text-sm font-extrabold ${
                  latestErrRate > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {latestErrRate}%
              </span>
            </div>
            <GlowSparkline
              points={metricsSeries}
              accessor={(p) => p.errorRate}
              stroke="#F43F5E"
              gradId="errGrad"
              maxVal={100}
              isAurora={isAurora}
            />
          </div>
        </div>
      </div>
    </section>
  );
});
