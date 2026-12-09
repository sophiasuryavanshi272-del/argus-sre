import React, { useState } from 'react';
import { Code2, FileText, Radio } from 'lucide-react';
import { ArgusSnapshot } from '../types';
import { ForensicsTab } from './ForensicsTab';
import { PostMortemTab } from './PostMortemTab';
import { TrafficLogsTab } from './TrafficLogsTab';

interface EvidenceDeckProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
  onClearMemory: () => void;
}

const TAB_ORDER = ['forensics', 'traffic', 'postmortem'] as const;
type TabId = (typeof TAB_ORDER)[number];

export const EvidenceDeck: React.FC<EvidenceDeckProps> = React.memo(({ snapshot, isAurora, onClearMemory }) => {
  const [tab, setTab] = useState<TabId>('forensics');

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const idx = TAB_ORDER.indexOf(tab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  };

  const tabBtn = (active: boolean) =>
    active
      ? 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/25'
      : isAurora
      ? 'bg-slate-800/80 text-slate-200 hover:bg-slate-800 hover:text-white'
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200';

  const { activeIncident, commits, trafficFeed, logs, latestPostMortem, incidentMemory } = snapshot;

  return (
    <section aria-labelledby="evidence-deck-heading" className={`rounded-3xl border p-5 backdrop-blur-xl ${isAurora ? 'border-indigo-500/25 bg-slate-900/75 shadow-[0_20px_50px_rgba(2,6,23,0.6)]' : 'border-slate-200/90 bg-white/95 shadow-xl shadow-slate-200/60'}`}>
      <h2 id="evidence-deck-heading" className="sr-only">
        Forensic Evidence, Live Traffic, and Post-Mortem Reports
      </h2>
      <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3.5 ${isAurora ? 'border-slate-800' : 'border-slate-200'}`}>
        <div role="tablist" aria-label="Evidence sections" className="flex flex-wrap gap-2">
          <button id="tab-forensics" type="button" role="tab" aria-selected={tab === 'forensics'} aria-controls="panel-forensics" onKeyDown={onTabKeyDown} onClick={() => setTab('forensics')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(tab === 'forensics')}`}>
            <Code2 className="h-4 w-4" aria-hidden="true" />
            Forensic Root Cause &amp; Git Diffs
          </button>

          <button id="tab-traffic" type="button" role="tab" aria-selected={tab === 'traffic'} aria-controls="panel-traffic" onKeyDown={onTabKeyDown} onClick={() => setTab('traffic')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(tab === 'traffic')}`}>
            <Radio className="h-4 w-4" aria-hidden="true" />
            Live HTTP Traffic &amp; Stack Logs
          </button>

          <button id="tab-postmortem" type="button" role="tab" aria-selected={tab === 'postmortem'} aria-controls="panel-postmortem" onKeyDown={onTabKeyDown} onClick={() => setTab('postmortem')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${tabBtn(tab === 'postmortem')}`}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Post-Mortem, Slack &amp; Memory ({incidentMemory.length})
          </button>
        </div>

        <span className={`font-mono text-[11px] font-semibold ${isAurora ? 'text-cyan-400' : 'text-indigo-700'}`}>
          Git Repo: target-repo/ • Commits: {commits.length}
        </span>
      </div>

      {tab === 'forensics' && <ForensicsTab activeIncident={activeIncident} commits={commits} isAurora={isAurora} />}
      {tab === 'traffic' && <TrafficLogsTab trafficFeed={trafficFeed} logs={logs} isAurora={isAurora} />}
      {tab === 'postmortem' && (
        <PostMortemTab
          activeIncident={activeIncident}
          latestPostMortem={latestPostMortem}
          incidentMemory={incidentMemory}
          isAurora={isAurora}
          onClearMemory={onClearMemory}
        />
      )}
    </section>
  );
});
