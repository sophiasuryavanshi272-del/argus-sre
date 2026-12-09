// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserSandbox } from '../../src/services/browserFallback';

describe('browserFallback static edge sandbox', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs canary probes, triggers recovery on chaos, self-adapts under sabotage, and resets cleanly', async () => {
    vi.useFakeTimers();
    let latest = null as ReturnType<ReturnType<typeof createBrowserSandbox>['getSnapshot']> | null;
    const sb = createBrowserSandbox((snap) => {
      latest = snap;
    });

    sb.handleAction('/api/agent/sabotage');
    sb.handleAction('/api/chaos/bad-commit');
    expect(sb.probeManual(null).status).toBe(500);

    // Advance fake timers through 2 canary cycles + async recovery phases
    await vi.advanceTimersByTimeAsync(7500);

    expect(latest?.activeIncident?.status).toBe('RESOLVED');
    expect(latest?.activeIncident?.strategyUsed).toBe('Strategy B (Self-Adapted)');
    expect(sb.probeManual('VIP20').status).toBe(200);

    sb.handleAction('/api/chaos/db-lock');
    expect(sb.probeManual(null).status).toBe(503);
    sb.handleAction('/api/reset');
    expect(sb.probeManual(null).status).toBe(200);

    sb.stop();
  });
});

