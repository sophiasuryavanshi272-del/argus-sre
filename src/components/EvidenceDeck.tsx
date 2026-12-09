import React, { useState } from 'react';
import {
  Brain,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  GitCommit,
  History,
  MessageSquare,
  Radio,
  Terminal,
} from 'lucide-react';
import { ArgusSnapshot } from '../types';

interface EvidenceDeckProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
  onClearMemory: () => void;
}

function DiffViewer({
  diffText,
  emptyLabel,
  isAurora,
}: {
  diffText: string;
  emptyLabel: string;
  isAurora: boolean;
}) {
  if (!diffText) {
    return (
      <div
        className={`rounded-2xl border border-dashed p-4 text-xs ${
          isAurora
            ? 'border-slate-700 bg-slate-950/60 text-slate-400'
            : 'border-slate-300 bg-slate-50 text-slate-500'
        }`}
      >
        {emptyLabel}
      </div>
    );
  }
  const lines = diffText.split('\n');
  return (
    <pre className="max-h-72 overflow-auto rounded-2xl border border-slate-800 bg-[#050814] p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 shadow-inner">
      {lines.map((line, i) => {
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

export const EvidenceDeck: React.FC<EvidenceDeckProps> = React.memo(({ snapshot, isAurora, onClearMemory }) => {
  const [tab, setTab] = useState<'forensics' | 'traffic' | 'postmortem'>('forensics');
  const [copied, setCopied] = useState(false);

  const tabOrder: Array<'forensics' | 'traffic' | 'postmortem'> = ['forensics', 'traffic', 'postmortem'];
  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const idx = tabOrder.indexOf(tab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setTab(tabOrder[(idx + 1) % tabOrder.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setTab(tabOrder[(idx - 1 + tabOrder.length) % tabOrder.length]);
    }
  };

  const { activeIncident, commits, trafficFeed, logs, latestPostMortem, incidentMemory } = snapshot;

  const downloadPostMortem = () => {
    if (!latestPostMortem) return;
    const blob = new Blob([latestPostMortem], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeIncident?.id || 'argus'}-postmortem.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyPostMortem = async () => {
    if (!latestPostMortem) return;
    await navigator.clipboard.writeText(latestPostMortem);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const tabBtn = (active: boolean) =>
    active
      ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/25'
      : isAurora
      ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
      : 'bg-slate-100 text-slate-600 hover:bg-slate-200';

  return (
    <section
      aria-label="Forensic Evidence, Traffic Logs, and Post-Mortem"
      className={`rounded-3xl border p-5 backdrop-blur-xl ${
        isAurora
          ? 'border-indigo-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]'
          : 'border-slate-200/90 bg-white/90 shadow-xl shadow-slate-200/60'
      }`}
    >
      <div
        className={`mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3.5 ${
          isAurora ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div role="tablist" aria-label="Evidence sections" className="flex flex-wrap gap-2">
          <button
            id="tab-forensics"
            type="button"
            role="tab"
            aria-selected={tab === 'forensics'}
            aria-controls="panel-forensics"
            onKeyDown={onTabKeyDown}
            onClick={() => setTab('forensics')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(
              tab === 'forensics'
            )}`}
          >
            <Code2 className="h-4 w-4" aria-hidden="true" />
            Forensic Root Cause &amp; Git Diffs
          </button>

          <button
            id="tab-traffic"
            type="button"
            role="tab"
            aria-selected={tab === 'traffic'}
            aria-controls="panel-traffic"
            onKeyDown={onTabKeyDown}
            onClick={() => setTab('traffic')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(
              tab === 'traffic'
            )}`}
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            Live HTTP Traffic &amp; Stack Logs
          </button>

          <button
            id="tab-postmortem"
            type="button"
            role="tab"
            aria-selected={tab === 'postmortem'}
            aria-controls="panel-postmortem"
            onKeyDown={onTabKeyDown}
            onClick={() => setTab('postmortem')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(
              tab === 'postmortem'
            )}`}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Post-Mortem, Slack &amp; Memory ({incidentMemory.length})
          </button>
        </div>

        <span className={`font-mono text-[11px] font-semibold ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>
          Git Repo: target-repo/ • Commits: {commits.length}
        </span>
      </div>

      {tab === 'forensics' && (
        <div id="panel-forensics" role="tabpanel" aria-labelledby="tab-forensics" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {activeIncident ? (
              <div
                className={`rounded-2xl border p-4 ${
                  isAurora ? 'border-indigo-500/35 bg-indigo-950/35' : 'border-indigo-200 bg-indigo-50/70'
                }`}
              >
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
                  <div className="mb-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
                    🧠 Matched Past Incident {activeIncident.matchedMemoryId} — Fast-Path Activated!
                  </div>
                )}

                <p className={`text-xs leading-relaxed font-medium ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
                  {activeIncident.forensic?.rootCause || 'Forensic Agent correlating error logs with recent Git commits...'}
                </p>

                {activeIncident.forensic && (
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                    <span
                      className={`rounded-lg border px-2.5 py-1 font-mono font-bold ${
                        isAurora ? 'border-slate-700 bg-slate-900 text-cyan-300' : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      File: {activeIncident.forensic.offendingFile}
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-1 font-semibold ${
                        isAurora ? 'border-indigo-500/40 bg-indigo-950/70 text-indigo-300' : 'border-indigo-200 bg-white text-indigo-700'
                      }`}
                    >
                      Engine: {activeIncident.forensic.aiEngine}
                    </span>
                  </div>
                )}

                <div className={`mt-3 space-y-2 border-t pt-3 ${isAurora ? 'border-slate-800' : 'border-indigo-200'}`}>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Agent Execution Timeline
                  </div>
                  <div className="max-h-48 space-y-1.5 overflow-auto pr-1">
                    {activeIncident.timeline.map((step, i) => (
                      <div
                        key={i}
                        className={`rounded-xl border p-2.5 text-xs ${
                          isAurora ? 'border-slate-800 bg-slate-950/75 text-slate-200' : 'border-slate-100 bg-white text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold text-cyan-400">
                          <span>{step.agent}</span>
                          <span className="font-mono text-slate-500">{step.time}</span>
                        </div>
                        <div className="mt-0.5">{step.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-2xl border border-dashed p-5 text-center ${
                  isAurora ? 'border-slate-700 bg-slate-950/50' : 'border-slate-300 bg-slate-50'
                }`}
              >
                <Brain className="mx-auto mb-2 h-8 w-8 text-cyan-400" />
                <div className={`text-sm font-bold ${isAurora ? 'text-white' : 'text-slate-800'}`}>
                  All Production Services Healthy
                </div>
                <p className={`mt-1 text-xs ${isAurora ? 'text-slate-400' : 'text-slate-500'}`}>
                  Click any Chaos button above to inject a real bug or DB lock and watch ARGUS correlate logs + Git diffs live.
                </p>
              </div>
            )}

            <div
              className={`rounded-2xl border p-3.5 ${
                isAurora ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className={`mb-2 flex items-center gap-1.5 text-xs font-extrabold ${isAurora ? 'text-slate-200' : 'text-slate-700'}`}>
                <GitCommit className="h-4 w-4 text-cyan-400" />
                Recent Git Commits (target-repo)
              </div>
              <div className="space-y-1.5">
                {commits.map((c) => (
                  <div
                    key={c.sha}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isAurora ? 'border-slate-800 bg-slate-900/90 text-slate-200' : 'border-slate-100 bg-white text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="mr-2 rounded bg-indigo-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {c.sha}
                      </span>
                      <span className="truncate font-semibold">{c.message}</span>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-400">{c.author}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-rose-400">Suspected Offending Git Diff</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {activeIncident?.forensic?.offendingSha || 'No suspect commit'}
                </span>
              </div>
              <DiffViewer
                diffText={activeIncident?.suspectedDiff || ''}
                emptyLabel="When a bad Git commit or auth corruption is deployed, ARGUS pulls the exact git show diff here."
                isAurora={isAurora}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-400">
                  Autonomous Remediation / Hotfix Patch Applied
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {activeIncident?.strategyUsed || 'Awaiting healing'}
                </span>
              </div>
              <DiffViewer
                diffText={activeIncident?.fixDiff || ''}
                emptyLabel="The autonomous revert or Strategy B hotfix diff will appear here once deployed."
                isAurora={isAurora}
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'traffic' && (
        <div id="panel-traffic" role="tabpanel" aria-labelledby="tab-traffic" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Live HTTP Request Stream (/target/*)
            </div>
            <div
              className={`max-h-80 overflow-auto rounded-2xl border ${
                isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <table className="w-full text-left text-xs">
                <thead
                  className={`sticky top-0 text-[11px] font-bold border-b ${
                    isAurora ? 'bg-slate-900 text-slate-400 border-slate-800' : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  <tr>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Endpoint</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Detail</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isAurora ? 'divide-slate-800/80' : 'divide-slate-200/70'}`}>
                  {trafficFeed.map((req) => (
                    <tr
                      key={req.id}
                      className={
                        req.status >= 400
                          ? isAurora
                            ? 'bg-rose-950/45'
                            : 'bg-rose-50/80'
                          : isAurora
                          ? 'text-slate-200'
                          : 'bg-white/70'
                      }
                    >
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{req.time}</td>
                      <td className="px-3 py-2 font-mono font-bold">
                        {req.method} {req.path}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                            req.status === 200 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {req.status} ({req.latencyMs}ms)
                        </span>
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2 text-[11px] text-slate-400">{req.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <Terminal className="h-4 w-4 text-cyan-400" />
              Agent &amp; Server Stack Logs
            </div>
            <div className="max-h-80 space-y-2 overflow-auto rounded-2xl border border-slate-800 bg-[#050814] p-3.5 font-mono text-[11px]">
              {logs.map((log) => (
                <div key={log.id} className="border-b border-slate-800/80 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">[{log.time}]</span>
                    <span
                      className={`font-bold ${
                        log.level === 'ERROR'
                          ? 'text-rose-400'
                          : log.level === 'WARN'
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                      }`}
                    >
                      {log.source}
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-200">{log.message}</div>
                  {log.stack && <div className="mt-1 whitespace-pre-wrap text-[10px] text-rose-300/80">{log.stack}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'postmortem' && (
        <div id="panel-postmortem" role="tabpanel" aria-labelledby="tab-postmortem" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {activeIncident?.slackAlert && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4">
                <div className="mb-1 flex items-center gap-2 text-xs font-extrabold text-emerald-400">
                  <MessageSquare className="h-4 w-4" />
                  Slack Auto-Dispatch Preview ({activeIncident.slackAlert.channel})
                </div>
                <div className={`text-sm font-extrabold ${isAurora ? 'text-white' : 'text-slate-900'}`}>
                  {activeIncident.slackAlert.title}
                </div>
                <div className={`mt-0.5 text-xs ${isAurora ? 'text-slate-300' : 'text-slate-700'}`}>
                  {activeIncident.slackAlert.summary}
                </div>
              </div>
            )}

            <div
              className={`rounded-2xl border p-4 ${
                isAurora ? 'border-slate-800 bg-slate-950/75' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className={`text-xs font-extrabold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>
                  Auto-Generated Incident Post-Mortem (.md)
                </span>
                {latestPostMortem && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={copyPostMortem}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        isAurora ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={downloadPostMortem}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .md
                    </button>
                  </div>
                )}
              </div>
              <pre
                className={`max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border p-3 font-mono text-[11px] ${
                  isAurora
                    ? 'border-slate-800 bg-[#050814] text-slate-300'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {latestPostMortem || 'Resolve an incident above to automatically generate a complete engineering Post-Mortem report.'}
              </pre>
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 lg:col-span-5 ${
              isAurora ? 'border-slate-800 bg-slate-950/75' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className={`flex items-center gap-2 text-xs font-extrabold ${isAurora ? 'text-white' : 'text-slate-800'}`}>
                <History className="h-4 w-4 text-cyan-400" />
                Incident Memory (Self-Learning Immunity)
              </div>
              {incidentMemory.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMemory}
                  className={`text-[11px] font-semibold ${isAurora ? 'text-slate-300 hover:text-rose-400' : 'text-slate-600 hover:text-rose-700'}`}
                >
                  Clear
                </button>
              )}
            </div>
            {incidentMemory.length === 0 ? (
              <p className={`text-xs ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                No resolved incidents yet. Once ARGUS resolves an outage, its signature is stored here so repeat failures trigger Fast-Path recovery!
              </p>
            ) : (
              <div className="space-y-2">
                {incidentMemory.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 text-xs ${
                      isAurora ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className={isAurora ? 'text-cyan-400' : 'text-indigo-700'}>
                        {item.id} • {item.kind}
                      </span>
                      <span className={isAurora ? 'text-emerald-400' : 'text-emerald-700'}>{item.mttrSeconds}s MTTR</span>
                    </div>
                    <div className={`mt-1 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>
                      {item.strategyUsed} • Saved ${item.savedUsd?.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
