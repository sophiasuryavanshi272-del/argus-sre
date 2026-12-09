import React from 'react';
import { Brain, GitCommit } from 'lucide-react';
import { GitCommit as GitCommitType, IncidentData } from '../types';

function DiffViewer({ diffText, emptyLabel, isAurora }: { diffText: string; emptyLabel: string; isAurora: boolean }) {
  if (!diffText) {
    return (
      <div className={`rounded-2xl border border-dashed p-4 text-xs ${isAurora ? 'border-slate-700 bg-slate-950/60 text-slate-300' : 'border-slate-300 bg-slate-50 text-slate-600'}`}>
        {emptyLabel}
      </div>
    );
  }
  return (
    <pre role="region" aria-label="Git diff output" tabIndex={0} className="max-h-72 overflow-auto rounded-2xl border border-slate-800 bg-[#050814] p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 shadow-inner">
      {diffText.split('\n').map((line, i) => {
        let cls = 'text-slate-300';
        if (line.startsWith('+') && !line.startsWith('+++')) cls = 'bg-emerald-500/20 text-emerald-300';
        else if (line.startsWith('-') && !line.startsWith('---')) cls = 'bg-rose-500/20 text-rose-300';
        else if (line.startsWith('@@')) cls = 'text-cyan-300';
        return (
          <div key={i} className={`px-1 ${cls}`}>
            {line || ' '}
          </div>
        );
      })}
    </pre>
  );
}

export const ForensicsTab: React.FC<{
  activeIncident: IncidentData | null;
  commits: GitCommitType[];
  isAurora: boolean;
}> = ({ activeIncident, commits, isAurora }) => (
  <div id="panel-forensics" role="tabpanel" aria-labelledby="tab-forensics" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
    <div className="space-y-4 lg:col-span-5">
      {activeIncident ? (
        <div className={`rounded-2xl border p-4 ${isAurora ? 'border-indigo-500/35 bg-indigo-950/35' : 'border-indigo-200 bg-indigo-50/70'}`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className={`text-xs font-extrabold uppercase tracking-wider ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>
              {activeIncident.id} Diagnosis
            </h2>
            {activeIncident.forensic && (
              <span className="rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                {activeIncident.forensic.confidence}% Confidence
              </span>
            )}
          </div>

          {activeIncident.matchedMemoryId && (
            <div className={`mb-2 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${isAurora ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : 'border-emerald-400 bg-emerald-50 text-emerald-800'}`}>
              🧠 Matched Past Incident {activeIncident.matchedMemoryId} — Fast-Path Activated!
            </div>
          )}

          <p className={`text-xs leading-relaxed font-medium ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
            {activeIncident.forensic?.rootCause || 'Forensic Agent correlating error logs with recent Git commits...'}
          </p>

          {activeIncident.forensic && (
            <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
              <span className={`rounded-lg border px-2.5 py-1 font-mono font-bold ${isAurora ? 'border-slate-700 bg-slate-900 text-cyan-300' : 'border-slate-200 bg-white text-slate-800'}`}>
                File: {activeIncident.forensic.offendingFile}
              </span>
              <span className={`rounded-lg border px-2.5 py-1 font-semibold ${isAurora ? 'border-indigo-500/40 bg-indigo-950/70 text-indigo-300' : 'border-indigo-200 bg-white text-indigo-800'}`}>
                Engine: {activeIncident.forensic.aiEngine}
              </span>
            </div>
          )}

          <div className={`mt-3 space-y-2 border-t pt-3 ${isAurora ? 'border-slate-800' : 'border-indigo-200'}`}>
            <div className={`text-[11px] font-extrabold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
              Agent Execution Timeline
            </div>
            <div className="max-h-48 space-y-1.5 overflow-auto pr-1">
              {activeIncident.timeline.map((step, i) => (
                <div key={i} className={`rounded-xl border p-2.5 text-xs ${isAurora ? 'border-slate-800 bg-slate-950/75 text-slate-200' : 'border-slate-200 bg-white text-slate-800'}`}>
                  <div className={`flex items-center justify-between text-[10px] font-bold ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>
                    <span>{step.agent}</span>
                    <span className={`font-mono ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{step.time}</span>
                  </div>
                  <div className="mt-0.5">{step.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className={`rounded-2xl border border-dashed p-5 text-center ${isAurora ? 'border-slate-700 bg-slate-950/50' : 'border-slate-300 bg-slate-50'}`}>
          <Brain className="mx-auto mb-2 h-8 w-8 text-cyan-500" aria-hidden="true" />
          <div className={`text-sm font-bold ${isAurora ? 'text-white' : 'text-slate-900'}`}>All Production Services Healthy</div>
          <p className={`mt-1 text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
            Click any Chaos button above to inject a real bug or DB lock and watch ARGUS correlate logs + Git diffs live.
          </p>
        </div>
      )}

      <div className={`rounded-2xl border p-3.5 ${isAurora ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-slate-50/70'}`}>
        <div className={`mb-2 flex items-center gap-1.5 text-xs font-extrabold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
          <GitCommit className="h-4 w-4 text-cyan-500" aria-hidden="true" />
          Recent Git Commits (target-repo)
        </div>
        <div className="space-y-1.5">
          {commits.map((c) => (
            <div key={c.sha} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${isAurora ? 'border-slate-800 bg-slate-900/90 text-slate-200' : 'border-slate-200 bg-white text-slate-800'}`}>
              <div className="min-w-0">
                <span className="mr-2 rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{c.sha}</span>
                <span className="truncate font-semibold">{c.message}</span>
              </div>
              <span className={`shrink-0 text-[10px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{c.author}</span>
            </div>
          ))}
        </div>
      </div>
    </div>

    <div className="space-y-4 lg:col-span-7">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className={`text-xs font-extrabold ${isAurora ? 'text-rose-400' : 'text-rose-700'}`}>Suspected Offending Git Diff</span>
          <span className={`font-mono text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{activeIncident?.forensic?.offendingSha || 'No suspect commit'}</span>
        </div>
        <DiffViewer diffText={activeIncident?.suspectedDiff || ''} emptyLabel="When a bad Git commit or auth corruption is deployed, ARGUS pulls the exact git show diff here." isAurora={isAurora} />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className={`text-xs font-extrabold ${isAurora ? 'text-emerald-400' : 'text-emerald-700'}`}>Autonomous Remediation / Hotfix Patch Applied</span>
          <span className={`font-mono text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{activeIncident?.strategyUsed || 'Awaiting healing'}</span>
        </div>
        <DiffViewer diffText={activeIncident?.fixDiff || ''} emptyLabel="The autonomous revert or Strategy B hotfix diff will appear here once deployed." isAurora={isAurora} />
      </div>
    </div>
  </div>
);

