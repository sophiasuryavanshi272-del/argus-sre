import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildDeterministicForensic,
  buildPostMortemMarkdown,
  classifyIncidentFromError,
  runForensicAnalysis,
} from '../../server/agentEngine.mjs';

describe('agentEngine', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('classifies runtime error signatures accurately', () => {
    expect(classifyIncidentFromError('ETIMEDOUT: Primary DB lock wait timeout')).toBe('DB_LOCK');
    expect(classifyIncidentFromError('ERR_INVALID_AUTH_CONFIG: Missing jwtIssuer')).toBe('AUTH_CORRUPT');
    expect(classifyIncidentFromError('TypeError: Cannot read properties of undefined')).toBe('BAD_COMMIT');
  });

  it('builds deterministic root cause and boosts confidence on memory hit', () => {
    const base = buildDeterministicForensic({
      incidentKind: 'BAD_COMMIT',
      errorMessage: 'TypeError',
      recentCommits: [{ sha: 'abc1234', author: 'Dev', message: 'promo' }],
      matchedMemory: null,
    });
    const repeated = buildDeterministicForensic({
      incidentKind: 'BAD_COMMIT',
      errorMessage: 'TypeError',
      recentCommits: [{ sha: 'abc1234', author: 'Dev', message: 'promo' }],
      matchedMemory: { id: 'INC-101' },
    });

    expect(base.offendingSha).toBe('abc1234');
    expect(base.confidence).toBe(97);
    expect(repeated.confidence).toBe(99);
  });

  it('sends Gemini API key in header rather than URL query and falls back cleanly on HTTP error', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rootCause: 'Null coupon check missing',
                    offendingSha: 'def5678',
                    offendingFile: 'pricing.cjs',
                    strategyA: 'Revert commit',
                    strategyB: 'Null-safe hotfix',
                    confidence: 98,
                    preventionTip: 'Add unit tests',
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await runForensicAnalysis({
      incidentKind: 'BAD_COMMIT',
      errorMessage: 'TypeError',
      stackTrace: 'at pricing.cjs:10',
      recentCommits: [{ sha: 'def5678', author: 'Dev', message: 'bad' }],
      suspectedCommitDiff: '+bug',
      matchedMemory: null,
      geminiApiKey: 'AIzaSyFakeKeyForHeaderCheck123',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0];
    expect(calledUrl).not.toContain('key=');
    expect(init.headers['x-goog-api-key']).toBe('AIzaSyFakeKeyForHeaderCheck123');
    expect(res.aiEngine).toContain('Gemini 2.5 Flash');

    // Verify graceful fallback when API fails
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const fb = await runForensicAnalysis({
      incidentKind: 'DB_LOCK',
      errorMessage: 'ETIMEDOUT',
      stackTrace: '',
      recentCommits: [],
      suspectedCommitDiff: '',
      matchedMemory: null,
      geminiApiKey: 'AIzaSyFakeKeyForHeaderCheck123',
    });
    expect(fb.aiEngine).toContain('Fallback');
    expect(fb.offendingFile).toContain('pg-primary');
  });

  it('formats complete Markdown post-mortem reports', () => {
    const md = buildPostMortemMarkdown({
      id: 'INC-105',
      kind: 'DB_LOCK',
      status: 'RESOLVED',
      detectedAt: '10:00:00',
      resolvedAt: '10:00:07',
      mttrSeconds: 7.2,
      savedUsd: 18849,
      forensic: {
        aiEngine: 'ARGUS Deterministic Forensic Core',
        offendingSha: 'runtime-pid-48291',
        offendingFile: 'pg-primary-us-east',
        rootCause: 'Deadlock on orders table',
        preventionTip: 'Add statement_timeout',
      },
      timeline: [{ time: '10:00:01', agent: 'Watcher Agent', message: 'Detected 503 burst' }],
      fixDiff: '+mode: replica-failover',
    });

    expect(md).toContain('# ARGUS Incident Post-Mortem — INC-105');
    expect(md).toContain('$18,849');
    expect(md).toContain('Deadlock on orders table');
  });
});

