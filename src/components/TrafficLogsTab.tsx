import React from 'react';
import { Terminal } from 'lucide-react';
import { LogEntry, TrafficEvent } from '../types';

export const TrafficLogsTab: React.FC<{
  trafficFeed: TrafficEvent[];
  logs: LogEntry[];
  isAurora: boolean;
}> = ({ trafficFeed, logs, isAurora }) => (
  <div id="panel-traffic" role="tabpanel" aria-labelledby="tab-traffic" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
    <div>
      <div className={`mb-2 text-xs font-extrabold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-700'}`}>
        Live HTTP Request Stream (/target/*)
      </div>
      <div role="region" aria-label="HTTP traffic table" tabIndex={0} className={`max-h-80 overflow-auto rounded-2xl border ${isAurora ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'}`}>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Live HTTP traffic stream for target endpoints</caption>
          <thead className={`sticky top-0 text-[11px] font-bold border-b ${isAurora ? 'bg-slate-900 text-slate-300 border-slate-800' : 'bg-white text-slate-700 border-slate-200'}`}>
            <tr>
              <th scope="col" className="px-3 py-2">Time</th>
              <th scope="col" className="px-3 py-2">Endpoint</th>
              <th scope="col" className="px-3 py-2">Status</th>
              <th scope="col" className="px-3 py-2">Detail</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isAurora ? 'divide-slate-800/80' : 'divide-slate-200/70'}`}>
            {trafficFeed.map((req) => (
              <tr key={req.id} className={req.status >= 400 ? (isAurora ? 'bg-rose-950/45' : 'bg-rose-50/80') : isAurora ? 'text-slate-200' : 'bg-white/80 text-slate-800'}>
                <td className={`px-3 py-2 font-mono text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{req.time}</td>
                <td className="px-3 py-2 font-mono font-bold">{req.method} {req.path}</td>
                <td className="px-3 py-2">
                  <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold ${req.status === 200 ? (isAurora ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-800') : 'bg-rose-600 text-white'}`}>
                    {req.status} ({req.latencyMs}ms)
                  </span>
                </td>
                <td className={`max-w-[180px] truncate px-3 py-2 text-[11px] ${isAurora ? 'text-slate-300' : 'text-slate-600'}`}>{req.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    <div>
      <div className={`mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${isAurora ? 'text-slate-300' : 'text-slate-700'}`}>
        <Terminal className="h-4 w-4 text-cyan-500" aria-hidden="true" />
        Agent &amp; Server Stack Logs
      </div>
      <div role="region" aria-label="Server stack logs" tabIndex={0} className="max-h-80 space-y-2 overflow-auto rounded-2xl border border-slate-800 bg-[#050814] p-3.5 font-mono text-[11px]">
        {logs.map((log) => (
          <div key={log.id} className="border-b border-slate-800/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">[{log.time}]</span>
              <span className={`font-bold ${log.level === 'ERROR' ? 'text-rose-400' : log.level === 'WARN' ? 'text-amber-300' : 'text-cyan-300'}`}>
                {log.source}
              </span>
            </div>
            <div className="mt-0.5 text-slate-200">{log.message}</div>
            {log.stack && <div className="mt-1 whitespace-pre-wrap text-[10px] text-rose-300/90">{log.stack}</div>}
          </div>
        ))}
      </div>
    </div>
  </div>
);

