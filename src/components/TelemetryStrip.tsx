import React from 'react';
import { Activity, Clock, DollarSign } from 'lucide-react';
import { ArgusSnapshot } from '../types';

export const ArgusRadarLogo: React.FC<{ outage: boolean; adapting: boolean }> = ({
  outage,
  adapting,
}) => {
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
};

export const TelemetryStrip: React.FC<{ snapshot: ArgusSnapshot; isAurora: boolean }> = React.memo(
  ({ snapshot, isAurora }) => {
    const hasOutage = Boolean(snapshot.activeIncident && snapshot.activeIncident.status !== 'RESOLVED');
    const isAdapting = snapshot.activeIncident?.status === 'ADAPTING_B';
    const latestMttr = snapshot.activeIncident?.mttrSeconds
      ? `${snapshot.activeIncident.mttrSeconds}s`
      : '< 8s target';
    const labelCls = isAurora ? 'text-slate-300' : 'text-slate-600';

    const postureCard = hasOutage
      ? isAurora
        ? 'border-rose-500/60 bg-gradient-to-br from-rose-950/80 to-slate-900 text-white'
        : 'border-rose-300 bg-rose-50 text-slate-900 shadow-md'
      : isAurora
      ? 'border-emerald-500/35 bg-gradient-to-br from-emerald-950/50 via-slate-900/90 to-slate-950 text-white'
      : 'border-emerald-200 bg-white/95 text-slate-900 shadow-md';

    return (
      <section aria-label="Key telemetry metrics" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className={`relative overflow-hidden rounded-2xl border p-4 backdrop-blur-md ${postureCard}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${labelCls}`}>
            <span>System Posture</span>
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${hasOutage ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'}`} />
          </div>
          <div className={`mt-1.5 text-xl font-bold ${hasOutage ? (isAurora ? 'text-rose-300' : 'text-rose-700') : (isAurora ? 'text-emerald-400' : 'text-emerald-700')}`}>
            {isAdapting ? 'Self-Adapting' : hasOutage ? 'Outage Active' : '200 OK Healthy'}
          </div>
          <div className={`mt-1 text-[11px] ${labelCls}`}>
            DB: {snapshot.dbMode} • Auth: {snapshot.authHealthy ? 'Valid' : 'Broken'}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 backdrop-blur-md ${isAurora ? 'border-cyan-500/30 bg-gradient-to-br from-cyan-950/45 via-slate-900/90 to-slate-950 text-white' : 'border-cyan-200 bg-white/95 text-slate-900 shadow-md'}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${labelCls}`}>
            <span>Revenue Protected</span>
            <DollarSign aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-cyan-400' : 'text-cyan-700'}`} />
          </div>
          <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-cyan-400' : 'text-cyan-700'}`}>
            ${snapshot.totalSavedUsd.toLocaleString()}
          </div>
          <div className={`mt-1 text-[11px] ${labelCls}`}>Saved vs 45m 2 AM manual triage</div>
        </div>

        <div className={`rounded-2xl border p-4 backdrop-blur-md ${isAurora ? 'border-indigo-500/30 bg-gradient-to-br from-indigo-950/50 via-slate-900/90 to-slate-950 text-white' : 'border-indigo-200 bg-white/95 text-slate-900 shadow-md'}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${labelCls}`}>
            <span>Recovery Speed (MTTR)</span>
            <Clock aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-indigo-400' : 'text-indigo-700'}`} />
          </div>
          <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-indigo-400' : 'text-indigo-700'}`}>
            {latestMttr}
          </div>
          <div className={`mt-1 text-[11px] ${labelCls}`}>Industry manual avg: 45m 00s</div>
        </div>

        <div className={`rounded-2xl border p-4 backdrop-blur-md ${isAurora ? 'border-violet-500/30 bg-gradient-to-br from-violet-950/50 via-slate-900/90 to-slate-950 text-white' : 'border-violet-200 bg-white/95 text-slate-900 shadow-md'}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${labelCls}`}>
            <span>Incidents Auto-Healed</span>
            <Activity aria-hidden="true" className={`h-4 w-4 ${isAurora ? 'text-violet-400' : 'text-violet-700'}`} />
          </div>
          <div className={`mt-1.5 font-mono text-2xl font-extrabold ${isAurora ? 'text-violet-400' : 'text-violet-700'}`}>
            {snapshot.totalHealedCount}
          </div>
          <div className={`mt-1 text-[11px] ${labelCls}`}>
            {snapshot.incidentMemory.length} patterns learned in memory
          </div>
        </div>
      </section>
    );
  }
);

