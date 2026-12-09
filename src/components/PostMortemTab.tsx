import React, { useState } from 'react';
import { Check, Copy, Download, History, MessageSquare } from 'lucide-react';
import { IncidentData, IncidentMemoryItem } from '../types';

export const PostMortemTab: React.FC<{
  activeIncident: IncidentData | null;
  latestPostMortem: string | null;
  incidentMemory: IncidentMemoryItem[];
  isAurora: boolean;
  onClearMemory: () => void;
}> = ({ activeIncident, latestPostMortem, incidentMemory, isAurora, onClearMemory }) => {
  const [copied, setCopied] = useState(false);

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

  return (
    <div id="panel-postmortem" role="tabpanel" aria-labelledby="tab-postmortem" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        {activeIncident?.slackAlert && (
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4">
            <div className={`mb-1 flex items-center gap-2 text-xs font-extrabold ${isAurora ? 'text-emerald-400' : 'text-emerald-800'}`}>
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Slack Auto-Dispatch Preview ({activeIncident.slackAlert.channel})
            </div>
            <div className={`text-sm font-extrabold ${isAurora ? 'text-white' : 'text-slate-900'}`}>{activeIncident.slackAlert.title}</div>
            <div className={`mt-0.5 text-xs ${isAurora ? 'text-slate-300' : 'text-slate-700'}`}>{activeIncident.slackAlert.summary}</div>
          </div>
        )}

        <div className={`rounded-2xl border p-4 ${isAurora ? 'border-slate-800 bg-slate-950/75' : 'border-slate-200 bg-slate-50'}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className={`text-xs font-extrabold ${isAurora ? 'text-slate-200' : 'text-slate-800'}`}>Auto-Generated Incident Post-Mortem (.md)</span>
            {latestPostMortem && (
              <div className="flex gap-2">
                <button type="button" aria-label="Copy post-mortem markdown" onClick={copyPostMortem} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${isAurora ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-300 bg-white text-slate-700'}`}>
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" aria-label="Download post-mortem markdown" onClick={downloadPostMortem} className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-2.5 py-1 text-[11px] font-bold text-white">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download .md
                </button>
              </div>
            )}
          </div>
          <pre role="region" aria-label="Post-mortem markdown report" tabIndex={0} className={`max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border p-3 font-mono text-[11px] ${isAurora ? 'border-slate-800 bg-[#050814] text-slate-300' : 'border-slate-200 bg-white text-slate-700'}`}>
            {latestPostMortem || 'Resolve an incident above to automatically generate a complete engineering Post-Mortem report.'}
          </pre>
        </div>
      </div>

      <div className={`rounded-2xl border p-4 lg:col-span-5 ${isAurora ? 'border-slate-800 bg-slate-950/75' : 'border-slate-200 bg-slate-50/70'}`}>
        <div className="mb-3 flex items-center justify-between">
          <div className={`flex items-center gap-2 text-xs font-extrabold ${isAurora ? 'text-white' : 'text-slate-800'}`}>
            <History className="h-4 w-4 text-cyan-500" aria-hidden="true" />
            Incident Memory (Self-Learning Immunity)
          </div>
          {incidentMemory.length > 0 && (
            <button type="button" onClick={onClearMemory} className={`text-[11px] font-semibold ${isAurora ? 'text-slate-300 hover:text-rose-400' : 'text-slate-600 hover:text-rose-700'}`}>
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
              <div key={item.id} className={`rounded-xl border p-3 text-xs ${isAurora ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-200 bg-white text-slate-800'}`}>
                <div className="flex items-center justify-between font-bold">
                  <span className={isAurora ? 'text-cyan-400' : 'text-indigo-700'}>{item.id} • {item.kind}</span>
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
  );
};

