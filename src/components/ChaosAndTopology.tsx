import React from 'react';
import { ArgusSnapshot } from '../types';
import { ChaosConsole } from './ChaosConsole';
import { ServiceTopology } from './ServiceTopology';

interface ChaosAndTopologyProps {
  snapshot: ArgusSnapshot;
  isAurora: boolean;
  onChaos: (endpoint: 'bad-commit' | 'db-lock' | 'auth-corrupt') => void;
  onSabotage: () => void;
  onApprove: () => void;
  onManualProbe: (couponCode: string | null) => Promise<{ status: number; body: unknown }>;
}

/**
 * Composes the Judge Chaos & Sabotage Console alongside the Live Service Architecture Map.
 */
export const ChaosAndTopology: React.FC<ChaosAndTopologyProps> = React.memo((props) => (
  <section aria-label="Chaos Engineering and Service Topology" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
    <ChaosConsole
      snapshot={props.snapshot}
      isAurora={props.isAurora}
      onChaos={props.onChaos}
      onSabotage={props.onSabotage}
      onApprove={props.onApprove}
      onManualProbe={props.onManualProbe}
    />
    <ServiceTopology snapshot={props.snapshot} isAurora={props.isAurora} />
  </section>
));
