import React from 'react';
import { Database, ShieldAlert, TrendingUp } from 'lucide-react';
import { ArgusSnapshot, MetricPoint } from '../types';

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
      <div className={`flex h-20 items-center justify-center text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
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

export const ServiceTopology: React.FC<{ snapshot: ArgusSnapshot; isAurora: boolean }> = React.memo(
  ({ snapshot, isAurora }) => {
    const { endpointHealth, metricsSeries } = snapshot;
    const latestLatency = metricsSeries[metricsSeries.length - 1]?.latencyMs ?? 18;
    const latestErrRate = metricsSeries[metricsSeries.length - 1]?.errorRate ?? 0;

    const healthOk = endpointHealth.health.status === 200;
    const ordersOk = endpointHealth.orders.status === 200;
    const checkoutOk = endpointHealth.checkout.status === 200;
    const dbOk = endpointHealth.primaryDb.status !== 'LOCKED';
    const dbFailover = endpointHealth.primaryDb.status === 'FAILOVER';
    const authOk = endpointHealth.authGateway.status === 'HEALTHY';

    const endpoints = [
      { top: '10px', name: '/target/health', ok: healthOk, badge: `${endpointHealth.health.status} OK`, meta: `${endpointHealth.health.latencyMs}ms` },
      { top: '80px', name: '/target/orders', ok: ordersOk, badge: ordersOk ? '200 OK' : `${endpointHealth.orders.status} ERR`, meta: `${endpointHealth.orders.latencyMs}ms • ${endpointHealth.orders.errCount} err` },
      { top: '150px', name: '/target/checkout', ok: checkoutOk, badge: checkoutOk ? '200 OK' : `${endpointHealth.checkout.status} ERR`, meta: `${endpointHealth.checkout.latencyMs}ms • ${endpointHealth.checkout.errCount} err` },
    ];

    return (
      <div className={`flex flex-col justify-between rounded-3xl border p-5 backdrop-blur-xl lg:col-span-7 ${isAurora ? 'border-cyan-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]' : 'border-cyan-200/80 bg-white/95 shadow-xl shadow-slate-200/60'}`}>
        <div>
          <div className="mb-3 flex items-center gap-3">
            <div aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className={`text-base sm:text-lg font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                Live Service Architecture &amp; Blast-Radius Map
              </h2>
              <p className={`text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                Real-time dependency beams highlight exact outage blast radius &amp; DB failover paths
              </p>
            </div>
          </div>

          <div
            role="region"
            aria-label="Service architecture blast radius diagram"
            tabIndex={0}
            className={`relative overflow-x-auto rounded-2xl border p-3.5 ${isAurora ? 'border-slate-800 bg-[#050814]/90' : 'border-slate-200 bg-slate-50/90'}`}
          >
            <div className="relative min-w-[540px] h-[212px]">
              <svg aria-hidden="true" viewBox="0 0 640 212" className="pointer-events-none absolute inset-0 h-full w-full">
                <path d="M 105 106 C 165 106, 165 36, 220 36" fill="none" stroke={healthOk ? '#10B981' : '#F43F5E'} strokeWidth="2.5" className="animate-flow-dash" />
                <path d="M 105 106 L 220 106" fill="none" stroke={ordersOk ? '#10B981' : '#F43F5E'} strokeWidth="2.5" className="animate-flow-dash" />
                <path d="M 105 106 C 165 106, 165 176, 220 176" fill="none" stroke={checkoutOk ? '#10B981' : '#F43F5E'} strokeWidth="2.5" className="animate-flow-dash" />
                <path d="M 395 106 C 430 106, 430 56, 465 56" fill="none" stroke={authOk ? '#22D3EE' : '#F43F5E'} strokeWidth="2.5" className="animate-flow-dash" />
                <path d="M 395 176 C 430 176, 430 56, 465 56" fill="none" stroke={authOk ? '#22D3EE' : '#F43F5E'} strokeWidth="2.2" className="animate-flow-dash" opacity="0.7" />
                <path d="M 395 106 C 430 106, 430 156, 465 156" fill="none" stroke={!dbOk ? '#F43F5E' : dbFailover ? '#F59E0B' : '#10B981'} strokeWidth="2.5" className="animate-flow-dash" />
                <path d="M 395 176 C 430 176, 430 156, 465 156" fill="none" stroke={!dbOk ? '#F43F5E' : dbFailover ? '#F59E0B' : '#10B981'} strokeWidth="2.5" className="animate-flow-dash" />
              </svg>

              <div style={{ left: '8px', top: '68px', width: '98px' }} className={`absolute rounded-2xl border p-2.5 text-center ${isAurora ? 'border-cyan-500/40 bg-slate-900 text-white' : 'border-indigo-300 bg-white text-slate-900'}`}>
                <div className={`text-[10px] font-extrabold uppercase ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>Canary Edge</div>
                <div className="mt-1 font-mono text-xs font-bold">HTTP Router</div>
                <div className={`mt-1 text-[10px] font-semibold ${isAurora ? 'text-emerald-400' : 'text-emerald-700'}`}>1.2s / tick</div>
              </div>

              {endpoints.map((ep) => (
                <div key={ep.name} style={{ left: '220px', top: ep.top, width: '175px' }} className={`absolute flex items-center justify-between rounded-xl border-2 px-3 py-2 transition ${!ep.ok ? (isAurora ? 'border-rose-500 bg-rose-950/90 text-white' : 'border-rose-500 bg-rose-50 text-slate-900') : isAurora ? 'border-emerald-500/40 bg-slate-900/95 text-white' : 'border-emerald-300 bg-white text-slate-900'}`}>
                  <div>
                    <div className="font-mono text-[11px] font-bold">{ep.name}</div>
                    <div className={`font-mono text-[10px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{ep.meta}</div>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${!ep.ok ? 'bg-rose-600 text-white animate-pulse' : 'bg-emerald-500 text-slate-950'}`}>{ep.badge}</span>
                </div>
              ))}

              <div style={{ left: '465px', top: '20px', width: '165px' }} className={`absolute rounded-2xl border-2 p-2.5 transition ${!authOk ? 'border-rose-500 bg-rose-950/90 text-white' : isAurora ? 'border-cyan-500/40 bg-slate-900/95 text-white' : 'border-cyan-300 bg-white text-slate-900'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold">JWT Auth Vault</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${authOk ? 'bg-cyan-500 text-slate-950' : 'bg-rose-600 text-white'}`}>{endpointHealth.authGateway.status}</span>
                </div>
                <div className={`mt-1 truncate font-mono text-[10px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{endpointHealth.authGateway.detail}</div>
              </div>

              <div style={{ left: '465px', top: '122px', width: '165px' }} className={`absolute rounded-2xl border-2 p-2.5 transition ${!dbOk ? 'border-rose-500 bg-rose-950/90 text-white' : dbFailover ? (isAurora ? 'border-amber-400 bg-amber-950/80 text-white' : 'border-amber-400 bg-amber-50 text-slate-900') : isAurora ? 'border-emerald-500/40 bg-slate-900/95 text-white' : 'border-emerald-300 bg-white text-slate-900'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold">PostgreSQL Pool</span>
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${!dbOk ? 'bg-rose-600 text-white animate-pulse' : dbFailover ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950'}`}>{endpointHealth.primaryDb.status}</span>
                </div>
                <div className={`mt-1 truncate font-mono text-[10px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{endpointHealth.primaryDb.detail}</div>
                <div className={`mt-0.5 font-mono text-[9px] ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>
                  {snapshot.circuitBreaker ? 'Circuit Breaker: ON' : `Mode: ${snapshot.dbMode}`}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={`rounded-2xl border p-3.5 ${isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50/90'}`}>
            <div className="mb-1 flex items-center justify-between">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
                <TrendingUp className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                Live Response Latency
              </span>
              <span className={`font-mono text-sm font-extrabold ${isAurora ? 'text-cyan-400' : 'text-cyan-700'}`}>{latestLatency} ms</span>
            </div>
            <GlowSparkline points={metricsSeries} accessor={(p) => p.latencyMs} stroke="#0891B2" gradId="latGrad" maxVal={140} isAurora={isAurora} />
          </div>

          <div className={`rounded-2xl border p-3.5 ${isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50/90'}`}>
            <div className="mb-1 flex items-center justify-between">
              <span className={`flex items-center gap-1.5 text-xs font-bold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
                <ShieldAlert className="h-4 w-4 text-rose-500" aria-hidden="true" />
                Live 5xx Error Spike Rate
              </span>
              <span className={`font-mono text-sm font-extrabold ${latestErrRate > 0 ? (isAurora ? 'text-rose-400' : 'text-rose-700') : (isAurora ? 'text-emerald-400' : 'text-emerald-700')}`}>{latestErrRate}%</span>
            </div>
            <GlowSparkline points={metricsSeries} accessor={(p) => p.errorRate} stroke="#E11D48" gradId="errGrad" maxVal={100} isAurora={isAurora} />
          </div>
        </div>
      </div>
    );
  }
);

