// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { ArgusSnapshot } from '../../src/types';

const MOCK_SNAPSHOT: ArgusSnapshot = {
  serverTime: '10:15:00',
  requireApproval: false,
  sabotageArmed: false,
  hasGeminiKey: false,
  trafficPaused: false,
  dbLocked: false,
  dbMode: 'primary',
  circuitBreaker: false,
  authHealthy: true,
  totalSavedUsd: 18840,
  totalHealedCount: 1,
  activeIncident: {
    id: 'INC-101',
    kind: 'BAD_COMMIT',
    status: 'RESOLVED',
    detectedAt: '10:14:00',
    resolvedAt: '10:14:07',
    mttrSeconds: 7.4,
    savedUsd: 18840,
    matchedMemoryId: null,
    errorSample: 'TypeError: Cannot read properties of undefined',
    stackSample: 'at pricing.cjs:10',
    suspectedDiff: '+const appliedPromo = promos[couponCode.trim()];',
    fixDiff: '+const cleanCode = typeof couponCode === "string" ? couponCode : "";',
    sabotaged: true,
    strategyUsed: 'Strategy B (Self-Adapted)',
    forensic: {
      rootCause: 'Unchecked promo property access in pricing.cjs',
      offendingSha: 'abc1234',
      offendingFile: 'target-repo/pricing.cjs:10',
      strategyA: 'Git Revert abc1234',
      strategyB: 'Null-safe hotfix patch',
      confidence: 98,
      preventionTip: 'Add null coupon unit test',
      aiEngine: 'ARGUS Deterministic Forensic Core',
    },
    slackAlert: {
      channel: '#sre-ops-alerts',
      title: 'INC-101 Auto-Resolved',
      summary: 'Verified 200 OK',
    },
    timeline: [{ time: '10:14:01', agent: 'Watcher Agent', message: '5xx spike detected' }],
  },
  latestPostMortem: '# ARGUS Incident Post-Mortem — INC-101',
  endpointHealth: {
    health: { status: 200, latencyMs: 10, okCount: 15, errCount: 0 },
    orders: { status: 200, latencyMs: 22, okCount: 15, errCount: 0 },
    checkout: { status: 200, latencyMs: 28, okCount: 14, errCount: 1 },
    primaryDb: { status: 'HEALTHY', detail: 'pg-primary-us-east' },
    authGateway: { status: 'HEALTHY', detail: 'kid-prod-2026-v3' },
  },
  pipeline: {
    probe: 'ACTIVE',
    watcher: 'WATCHING',
    forensic: 'DONE',
    gate: 'DONE',
    healerA: 'FAILED',
    healerB: 'DONE',
    verifier: 'DONE',
  },
  workflows: [
    { id: 'WF-01', name: 'Synthetic Canary Probe', desc: 'Checks /health, /orders, /checkout', status: 'RUNNING', runs: 12 },
  ],
  commits: [{ sha: 'abc1234', author: 'ARGUS CI', when: '1m ago', message: 'fix(argus): null-safe guard' }],
  logs: [{ id: '1', time: '10:14:07', level: 'INFO', source: 'Verifier Agent', message: 'INC-101 RESOLVED' }],
  trafficFeed: [{ id: 't1', time: '10:14:07', method: 'POST', path: '/target/checkout', status: 200, latencyMs: 24, detail: 'ORD-3011' }],
  metricsSeries: [
    { time: '10:14:00', latencyMs: 20, errorRate: 0 },
    { time: '10:14:07', latencyMs: 24, errorRate: 0 },
  ],
  incidentMemory: [
    { id: 'INC-101', kind: 'BAD_COMMIT', offendingSha: 'abc1234', strategyUsed: 'Strategy B', mttrSeconds: 7.4, savedUsd: 18840, resolvedAt: '10:14:07' },
  ],
};

describe('ARGUS UI & Accessibility', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => MOCK_SNAPSHOT,
      })
    );
    class MockEventSource {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      close() {}
    }
    vi.stubGlobal('EventSource', MockEventSource);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders semantic landmarks, skip link, KPI cards, and live status announcement', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('ARGUS')).toBeInTheDocument());

    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/INC-101 RESOLVED/);
    expect(screen.getByText('$18,840')).toBeInTheDocument();
  });

  it('supports keyboard accessible WAI-ARIA tabs and Escape-closable API key dialog', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole('tablist')).toBeInTheDocument());

    const forensicsTab = screen.getByRole('tab', { name: /Forensic Root Cause/i });
    const trafficTab = screen.getByRole('tab', { name: /Live HTTP Traffic/i });
    expect(forensicsTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(forensicsTab, { key: 'ArrowRight' });
    expect(trafficTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'panel-traffic');

    const keyBtn = screen.getByRole('button', { name: /AI Key/i });
    fireEvent.click(keyBtn);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText(/Gemini API Key/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('toggles theme mode, triggers chaos/sabotage actions, and renders post-mortem tab', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('ARGUS')).toBeInTheDocument());

    const themeBtn = screen.getByRole('button', { name: /Switch to Daylight theme/i });
    fireEvent.click(themeBtn);
    expect(themeBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /1\. Deploy Bad Git Commit/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sabotage Strategy A/i }));
    fireEvent.click(screen.getByRole('button', { name: /Test Checkout/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/chaos/bad-commit', expect.objectContaining({ method: 'POST' }));
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/agent/sabotage', expect.objectContaining({ method: 'POST' }));
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/probe-manual', expect.objectContaining({ method: 'POST' }));
    });

    const postMortemTab = screen.getByRole('tab', { name: /Post-Mortem, Slack & Memory/i });
    fireEvent.click(postMortemTab);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', 'panel-postmortem');
    expect(screen.getByText(/Slack Auto-Dispatch Preview/i)).toBeInTheDocument();

    // Test Copy Post-Mortem and Clear Memory actions
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    fireEvent.click(screen.getByRole('button', { name: /Copy/i }));
    await waitFor(() => expect(screen.getByText(/Copied/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/memory/clear', expect.objectContaining({ method: 'POST' }));
    });
  });

  it('saves Gemini API key through dialog and triggers Reset action', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('ARGUS')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /AI Key/i }));
    const input = screen.getByLabelText(/Gemini API Key/i);
    fireEvent.change(input, { target: { value: 'AIzaSyDemoKey123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Key/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/settings',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ geminiApiKey: 'AIzaSyDemoKey123456' }),
        })
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/reset', expect.objectContaining({ method: 'POST' }));
    });
  });

  it('activates browser sandbox cleanly when hosted statically without a backend API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('404 Not Found')));
    render(<App />);
    await waitFor(() => expect(screen.getByText('ARGUS')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Sabotage Strategy A/i }));
    fireEvent.click(screen.getByRole('button', { name: /1\. Deploy Bad Git Commit/i }));
    fireEvent.click(screen.getByRole('button', { name: /Test Checkout/i }));

    await waitFor(() => expect(screen.getByText(/HTTP 500/i)).toBeInTheDocument());
  });

  it('renders accessible traffic table headers, stack logs, and download post-mortem button', async () => {
    const createUrlMock = vi.fn().mockReturnValue('blob:mock-md');
    const revokeUrlMock = vi.fn();
    Object.assign(URL, { createObjectURL: createUrlMock, revokeObjectURL: revokeUrlMock });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);
    await waitFor(() => expect(screen.getByText('ARGUS')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /Live HTTP Traffic/i }));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Endpoint/i })).toHaveAttribute('scope', 'col');
    expect(screen.getByText('INC-101 RESOLVED')).toBeInTheDocument();
    expect(screen.getByText('ORD-3011')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Post-Mortem, Slack & Memory/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download post-mortem markdown/i }));
    expect(createUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeUrlMock).toHaveBeenCalledWith('blob:mock-md');
    clickSpy.mockRestore();
  });

  it('renders approval gate action when incident awaits human sign-off', async () => {
    const awaitingSnapshot: ArgusSnapshot = {
      ...MOCK_SNAPSHOT,
      requireApproval: true,
      activeIncident: {
        ...MOCK_SNAPSHOT.activeIncident!,
        status: 'AWAITING_APPROVAL',
        mttrSeconds: null,
      },
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => awaitingSnapshot }));

    render(<App />);
    const approveBtn = await screen.findByRole('button', { name: /Approve & Execute Remediation Now/i });
    fireEvent.click(approveBtn);
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/agent/approve', expect.objectContaining({ method: 'POST' }));
    });
  });

  it('handles ArrowLeft keyboard tabbing and empty healthy incident state cleanly', async () => {
    const healthySnapshot: ArgusSnapshot = {
      ...MOCK_SNAPSHOT,
      activeIncident: null,
      latestPostMortem: null,
      incidentMemory: [],
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => healthySnapshot }));

    render(<App />);
    await waitFor(() => expect(screen.getByText(/All Production Services Healthy/i)).toBeInTheDocument());

    const forensicsTab = screen.getByRole('tab', { name: /Forensic Root Cause/i });
    const postMortemTab = screen.getByRole('tab', { name: /Post-Mortem, Slack & Memory/i });
    fireEvent.keyDown(forensicsTab, { key: 'ArrowLeft' });
    expect(postMortemTab).toHaveAttribute('aria-selected', 'true');
  });
});

