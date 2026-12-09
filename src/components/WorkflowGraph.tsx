import React from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  FileSearch,
  GitBranch,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { getNodePalette, getWorkflowBadgeClass } from '../constants/uiThemes';
import { ArgusSnapshot } from '../types';

interface WorkflowGraphProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
}

const SEGMENTS = [
  'M 174 68 L 205 68',
  'M 379 68 L 410 68',
  'M 584 68 L 615 68',
  'M 789 68 L 820 68',
  'M 994 68 L 1025 68',
];
const DETOUR_DOWN_PATH = 'M 907 124 C 907 156, 865 156, 865 168';
const DETOUR_UP_PATH = 'M 1038 214 C 1113 214, 1113 160, 1113 124';

export const WorkflowGraph: React.FC<WorkflowGraphProps> = React.memo(({ snapshot, isAurora }) => {
  const { pipeline, workflows, activeIncident } = snapshot;

  const mainNodes = [
    { key: 'probe', leftPct: 0, title: '1. Canary Probe', sub: 'Live HTTP /target/*', state: pipeline.probe, Icon: Activity },
    { key: 'watcher', leftPct: 17.1, title: '2. Watcher Agent', sub: '5xx & Latency Guard', state: pipeline.watcher, Icon: Eye },
    { key: 'forensic', leftPct: 34.2, title: '3. Forensic Agent', sub: 'Logs + Git Diff AI', state: pipeline.forensic, Icon: FileSearch },
    { key: 'gate', leftPct: 51.3, title: '4. Policy Gate', sub: snapshot.requireApproval ? 'Human Approval' : 'Auto-Authorized', state: pipeline.gate, Icon: ShieldCheck },
    { key: 'healerA', leftPct: 68.4, title: '5A. Strategy A', sub: 'Git Revert / Unlock', state: pipeline.healerA, Icon: Wrench },
    { key: 'verifier', leftPct: 85.5, title: '6. Verifier + RCA', sub: '3x Probes + Slack', state: pipeline.verifier, Icon: CheckCircle2 },
  ];

  const adaptingActive = pipeline.healerB === 'RUNNING' || pipeline.healerB === 'DONE';
  const healerBV = getNodePalette(pipeline.healerB, isAurora);
  const wireColors = mainNodes.slice(0, -1).map((n) => {
    if (n.state === 'DONE' || n.state === 'RUNNING' || n.state === 'ACTIVE') return '#22D3EE';
    if (n.state === 'ALERT' || n.state === 'FAILED') return '#F43F5E';
    return isAurora ? '#334155' : '#CBD5E1';
  });

  return (
    <section
      aria-labelledby="workflow-canvas-heading"
      className={`rounded-3xl border p-5 backdrop-blur-xl transition-colors ${
        isAurora ? 'border-indigo-500/25 bg-slate-900/75 shadow-[0_20px_60px_rgba(2,6,23,0.7)]' : 'border-indigo-200/80 bg-white/90 shadow-xl shadow-indigo-100/60'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <h2 id="workflow-canvas-heading" className={`text-base sm:text-lg font-bold tracking-tight ${isAurora ? 'text-white' : 'text-slate-900'}`}>
              Autonomous Multi-Agent Workflow Canvas
            </h2>
            <p className={`text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              Live data packets stream through agents — sabotage Strategy A to watch the adaptive detour path fire
            </p>
          </div>
        </div>

        {activeIncident ? (
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold ${activeIncident.status === 'RESOLVED' ? (isAurora ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300' : 'border-emerald-400 bg-emerald-50 text-emerald-800') : (isAurora ? 'border-rose-400/60 bg-rose-500/20 text-rose-300 animate-pulse' : 'border-rose-400 bg-rose-50 text-rose-800 animate-pulse')}`}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {activeIncident.id} • {activeIncident.status.replace('_', ' ')}
          </span>
        ) : (
          <span className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold ${isAurora ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300' : 'border-emerald-300 bg-emerald-50 text-emerald-800'}`}>
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            All 6 Workflows Armed
          </span>
        )}
      </div>

      <div
        role="region"
        aria-label="Multi-agent workflow pipeline diagram"
        tabIndex={0}
        className={`overflow-x-auto rounded-2xl border p-4 ${isAurora ? 'border-slate-800 bg-[#050814]/90' : 'border-indigo-100 bg-gradient-to-br from-slate-50 to-indigo-50/40'}`}
      >
        <div className="relative min-w-[940px] h-[272px]">
          <svg aria-hidden="true" viewBox="0 0 1200 272" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            <defs>
              <filter id="glowOrb" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {SEGMENTS.map((d, idx) => {
              const stroke = wireColors[idx];
              const isFlowing = mainNodes[idx].state !== 'IDLE';
              return (
                <g key={d}>
                  <path d={d} fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" className={isFlowing ? 'animate-flow-dash' : ''} opacity={isFlowing ? 0.95 : 0.45} />
                  {isFlowing && (
                    <circle r="4.5" fill={stroke} filter="url(#glowOrb)">
                      <animateMotion dur="1.1s" repeatCount="indefinite" path={d} />
                    </circle>
                  )}
                </g>
              );
            })}

            <path d={DETOUR_DOWN_PATH} fill="none" stroke={adaptingActive || pipeline.healerA === 'FAILED' ? '#F59E0B' : isAurora ? '#334155' : '#CBD5E1'} strokeWidth={adaptingActive ? '3.5' : '2.5'} strokeDasharray="7 6" className={adaptingActive ? 'animate-flow-dash' : ''} />
            <path d={DETOUR_UP_PATH} fill="none" stroke={pipeline.healerB === 'DONE' ? '#10B981' : adaptingActive ? '#F59E0B' : isAurora ? '#334155' : '#CBD5E1'} strokeWidth={adaptingActive ? '3.5' : '2.5'} strokeDasharray="7 6" className={adaptingActive ? 'animate-flow-dash' : ''} />

            {adaptingActive && (
              <>
                <circle r="5" fill="#FBBF24" filter="url(#glowOrb)">
                  <animateMotion dur="0.9s" repeatCount="indefinite" path={DETOUR_DOWN_PATH} />
                </circle>
                <circle r="5" fill="#34D399" filter="url(#glowOrb)">
                  <animateMotion dur="0.9s" repeatCount="indefinite" path={DETOUR_UP_PATH} />
                </circle>
              </>
            )}
          </svg>

          {mainNodes.map((node) => {
            const p = getNodePalette(node.state, isAurora);
            const Icon = node.Icon;
            return (
              <div key={node.key} style={{ left: `${node.leftPct}%`, width: '14.5%', top: '14px', height: '110px' }} className={`absolute flex flex-col justify-between rounded-2xl border-2 p-3 transition-all duration-300 ${p.card}`}>
                <div className="flex items-center justify-between gap-1">
                  <div className={`rounded-xl border p-1.5 ${p.iconWrap}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${p.badge}`}>{p.label}</span>
                </div>
                <div>
                  <div className={`text-xs font-bold leading-tight ${p.title}`}>{node.title}</div>
                  <div className={`mt-0.5 text-[11px] font-medium leading-tight ${p.sub}`}>{node.sub}</div>
                </div>
              </div>
            );
          })}

          <div style={{ left: '1.5%', top: '176px', width: '48%' }} className={`absolute flex items-center gap-2.5 rounded-2xl border px-4 py-3 ${isAurora ? 'border-slate-800/90 bg-slate-900/60 text-slate-300' : 'border-indigo-100 bg-white/85 text-slate-700'}`}>
            <RefreshCw aria-hidden="true" className={`h-4 w-4 shrink-0 ${adaptingActive ? 'animate-spin text-amber-400' : 'text-indigo-500'}`} />
            <div className="text-xs">
              <span className={`font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>Self-Adaptation Detour Branch:</span> If Strategy A is blocked or sabotaged, ARGUS re-routes live to Strategy B (null-safe hotfix or read-replica failover).
            </div>
          </div>

          <div style={{ left: '53.5%', width: '33%', top: '166px', height: '94px' }} className={`absolute flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 transition-all duration-300 ${healerBV.card}`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className={`rounded-xl border p-2 shrink-0 ${healerBV.iconWrap}`}>
                {pipeline.healerA === 'FAILED' && !adaptingActive ? <XCircle className="h-5 w-5 text-rose-400" aria-hidden="true" /> : <Zap className="h-5 w-5" aria-hidden="true" />}
              </div>
              <div className="min-w-0">
                <div className={`truncate text-xs font-bold ${healerBV.title}`}>5B. Self-Adapting Strategy B</div>
                <div className={`mt-0.5 line-clamp-2 text-[11px] ${healerBV.sub}`}>
                  {activeIncident?.forensic?.strategyB || 'Autonomous hotfix patch + DB replica failover'}
                </div>
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${healerBV.badge}`}>
              {pipeline.healerB === 'RUNNING' ? 'ADAPTING' : healerBV.label}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
            <Bot className="h-4 w-4 text-cyan-500" aria-hidden="true" />
            <span>Continuous &amp; Event-Driven SRE Automations ({workflows.length})</span>
          </div>
          <span className={`font-mono text-[11px] ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>SSE Live Stream</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {workflows.map((wf) => {
            const isHot = wf.status === 'RUNNING' || wf.status === 'TRIGGERED' || wf.status === 'ADAPTING';
            return (
              <div key={wf.id} className={`group relative overflow-hidden rounded-2xl border p-3.5 transition ${isAurora ? 'border-slate-800 bg-slate-950/65 hover:border-cyan-500/40' : 'border-slate-200 bg-white/90 hover:border-indigo-300'}`}>
                <div aria-hidden="true" className={`absolute left-0 top-0 h-full w-1 ${isHot ? 'bg-gradient-to-b from-cyan-400 to-indigo-500' : wf.status === 'DONE' ? 'bg-emerald-500' : 'bg-slate-600/30'}`} />
                <div className="flex items-start justify-between gap-2 pl-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-gradient-to-r from-indigo-600 to-cyan-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{wf.id}</span>
                      <span className={`truncate text-xs font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>{wf.name}</span>
                    </div>
                    <p className={`mt-1 text-[11px] leading-snug ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{wf.desc}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${getWorkflowBadgeClass(wf.status, isAurora)}`}>{wf.status}</span>
                    <span className={`font-mono text-[10px] font-semibold ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{wf.runs} runs</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {snapshot.sabotageArmed && (
        <div role="status" className={`mt-3 flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold ${isAurora ? 'border-amber-400/50 bg-amber-500/15 text-amber-200' : 'border-amber-400 bg-amber-50 text-amber-900'}`}>
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span>Sabotage ARMED — Strategy A will be blocked on the next incident so you see the Strategy B detour light up live!</span>
        </div>
      )}
    </section>
  );
});
