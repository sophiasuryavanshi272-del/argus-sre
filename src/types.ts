export interface EndpointMetrics {
  status: number;
  latencyMs: number;
  okCount: number;
  errCount: number;
}

export interface ServiceNodeStatus {
  status: string;
  detail: string;
}

export interface WorkflowItem {
  id: string;
  name: string;
  desc: string;
  status: 'RUNNING' | 'WATCHING' | 'STANDBY' | 'TRIGGERED' | 'ADAPTING' | 'DONE';
  runs: number;
}

export interface GitCommit {
  sha: string;
  author: string;
  when: string;
  message: string;
}

export interface LogEntry {
  id: string;
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  source: string;
  message: string;
  stack?: string;
}

export interface TrafficEvent {
  id: string;
  time: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  detail: string;
}

export interface MetricPoint {
  time: string;
  latencyMs: number;
  errorRate: number;
}

export interface TimelineEntry {
  time: string;
  agent: string;
  message: string;
}

export interface ForensicReport {
  rootCause: string;
  offendingSha: string;
  offendingFile: string;
  strategyA: string;
  strategyB: string;
  confidence: number;
  preventionTip: string;
  aiEngine: string;
}

export interface IncidentData {
  id: string;
  kind: 'BAD_COMMIT' | 'DB_LOCK' | 'AUTH_CORRUPT';
  status: 'DETECTED' | 'DIAGNOSED' | 'AWAITING_APPROVAL' | 'REMEDIATING_A' | 'ADAPTING_B' | 'VERIFYING' | 'RESOLVED';
  detectedAt: string;
  resolvedAt: string | null;
  mttrSeconds: number | null;
  savedUsd: number | null;
  matchedMemoryId: string | null;
  errorSample: string;
  stackSample: string;
  suspectedDiff: string;
  fixDiff: string;
  sabotaged: boolean;
  strategyUsed: string;
  forensic: ForensicReport | null;
  slackAlert: { channel: string; title: string; summary: string } | null;
  timeline: TimelineEntry[];
}

export interface IncidentMemoryItem {
  id: string;
  kind: string;
  offendingSha: string;
  strategyUsed: string;
  mttrSeconds: number;
  savedUsd: number;
  resolvedAt: string;
}

export interface ArgusSnapshot {
  serverTime: string;
  requireApproval: boolean;
  sabotageArmed: boolean;
  hasGeminiKey: boolean;
  trafficPaused: boolean;
  dbLocked: boolean;
  dbMode: string;
  circuitBreaker: boolean;
  authHealthy: boolean;
  totalSavedUsd: number;
  totalHealedCount: number;
  activeIncident: IncidentData | null;
  latestPostMortem: string | null;
  endpointHealth: {
    health: EndpointMetrics;
    orders: EndpointMetrics;
    checkout: EndpointMetrics;
    primaryDb: ServiceNodeStatus;
    authGateway: ServiceNodeStatus;
  };
  pipeline: {
    probe: string;
    watcher: string;
    forensic: string;
    gate: string;
    healerA: string;
    healerB: string;
    verifier: string;
  };
  workflows: WorkflowItem[];
  commits: GitCommit[];
  logs: LogEntry[];
  trafficFeed: TrafficEvent[];
  metricsSeries: MetricPoint[];
  incidentMemory: IncidentMemoryItem[];
}

