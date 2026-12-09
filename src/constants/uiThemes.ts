/**
 * Shared Aurora / Daylight theme palettes and accessible contrast helpers.
 */
export function getNodePalette(state: string, isAurora: boolean) {
  switch (state) {
    case 'RUNNING':
    case 'ACTIVE':
      return {
        card: isAurora
          ? 'border-cyan-400/80 bg-gradient-to-br from-indigo-950/90 via-slate-900/95 to-cyan-950/80 shadow-[0_0_24px_rgba(34,211,238,0.22)] animate-neon-pulse'
          : 'border-indigo-500 bg-gradient-to-br from-indigo-50 to-cyan-50 shadow-lg shadow-indigo-500/15',
        badge: 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white shadow-sm',
        iconWrap: isAurora ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30' : 'bg-indigo-100 text-indigo-700 border-indigo-200',
        title: isAurora ? 'text-white' : 'text-slate-900',
        sub: isAurora ? 'text-cyan-200/90' : 'text-slate-700',
        label: state === 'ACTIVE' ? 'LIVE' : 'RUNNING',
      };
    case 'WATCHING':
      return {
        card: isAurora
          ? 'border-indigo-400/60 bg-gradient-to-br from-slate-900/95 to-indigo-950/75 shadow-[0_0_18px_rgba(99,102,241,0.18)]'
          : 'border-cyan-500 bg-cyan-50/90 shadow-md',
        badge: 'bg-indigo-500 text-white',
        iconWrap: isAurora ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30' : 'bg-cyan-100 text-cyan-700 border-cyan-200',
        title: isAurora ? 'text-white' : 'text-slate-900',
        sub: isAurora ? 'text-slate-300' : 'text-slate-700',
        label: 'WATCHING',
      };
    case 'ALERT':
    case 'FAILED':
      return {
        card: isAurora
          ? 'border-rose-500/90 bg-gradient-to-br from-rose-950/90 to-slate-950 shadow-[0_0_26px_rgba(244,63,94,0.3)]'
          : 'border-rose-500 bg-rose-50 shadow-lg shadow-rose-500/15',
        badge: 'bg-rose-600 text-white',
        iconWrap: isAurora ? 'bg-rose-500/20 text-rose-300 border-rose-400/40' : 'bg-rose-100 text-rose-700 border-rose-200',
        title: isAurora ? 'text-white' : 'text-slate-900',
        sub: isAurora ? 'text-rose-200' : 'text-rose-800',
        label: state,
      };
    case 'WAITING':
      return {
        card: isAurora
          ? 'border-amber-400 bg-gradient-to-br from-amber-950/85 to-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.28)] animate-pulse'
          : 'border-amber-500 bg-amber-50 shadow-lg animate-pulse',
        badge: 'bg-amber-500 text-slate-950',
        iconWrap: isAurora ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-amber-100 text-amber-800 border-amber-200',
        title: isAurora ? 'text-white' : 'text-slate-900',
        sub: isAurora ? 'text-amber-200' : 'text-amber-800',
        label: 'APPROVAL',
      };
    case 'DONE':
      return {
        card: isAurora
          ? 'border-emerald-400/75 bg-gradient-to-br from-emerald-950/80 via-slate-900/95 to-teal-950/75 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
          : 'border-emerald-500 bg-emerald-50/90 shadow-md',
        badge: 'bg-emerald-500 text-slate-950',
        iconWrap: isAurora ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200',
        title: isAurora ? 'text-white' : 'text-slate-900',
        sub: isAurora ? 'text-emerald-200/90' : 'text-emerald-800',
        label: 'VERIFIED',
      };
    default:
      return {
        card: isAurora
          ? 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500/80'
          : 'border-slate-200 bg-white/85',
        badge: isAurora ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700',
        iconWrap: isAurora ? 'bg-slate-800/80 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-200',
        title: isAurora ? 'text-slate-200' : 'text-slate-900',
        sub: isAurora ? 'text-slate-300' : 'text-slate-600',
        label: 'STANDBY',
      };
  }
}

export function getWorkflowBadgeClass(status: string, isAurora: boolean): string {
  switch (status) {
    case 'RUNNING':
      return isAurora ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40' : 'bg-cyan-100 text-cyan-900 border-cyan-300';
    case 'WATCHING':
      return isAurora ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40' : 'bg-indigo-100 text-indigo-900 border-indigo-300';
    case 'TRIGGERED':
      return isAurora ? 'bg-rose-500/25 text-rose-300 border-rose-400/50 animate-pulse' : 'bg-rose-100 text-rose-900 border-rose-300 animate-pulse';
    case 'ADAPTING':
      return isAurora ? 'bg-amber-500/25 text-amber-300 border-amber-400/50 animate-pulse' : 'bg-amber-100 text-amber-900 border-amber-300 animate-pulse';
    case 'DONE':
      return isAurora ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-emerald-100 text-emerald-900 border-emerald-300';
    default:
      return isAurora ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

