import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTargetStore } from '../../server/gitTarget.mjs';

describe('gitTarget isolated store', () => {
  let tmpDir;
  let store;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'argus-git-test-'));
    store = createTargetStore(tmpDir);
    store.initTargetEnvironment();
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('computes accurate checkout totals across null, valid, and unknown coupons', () => {
    const { calculateCheckout } = store.loadPricingModule();
    expect(calculateCheckout([{ price: 100, qty: 1 }], null).total).toBe(108);
    expect(calculateCheckout([{ price: 100, qty: 1 }], 'VIP20').total).toBe(86.4);
    expect(calculateCheckout([{ price: 100, qty: 1 }], 'UNKNOWN').total).toBe(108);
    expect(() => calculateCheckout([], null)).toThrow(/at least one item/);
  });

  it('deploys a real buggy git commit that crashes checkout and repairs it via autonomous hotfix', () => {
    const commit = store.deployBuggyCommit();
    expect(commit.sha).toMatch(/^[0-9a-f]{4,40}$/i);
    expect(commit.diff).toContain('appliedPromo.discountPercent');

    const brokenMod = store.loadPricingModule();
    expect(() => brokenMod.calculateCheckout([{ price: 50, qty: 1 }], null)).toThrow();

    const fix = store.applyAutonomousHotfix('BAD_COMMIT');
    expect(fix.diff).toContain("typeof couponCode === 'string'");

    const fixedMod = store.loadPricingModule();
    expect(fixedMod.calculateCheckout([{ price: 50, qty: 1 }], null).total).toBe(54);
  });

  it('applies read-replica failover config on DB_LOCK hotfix and resets cleanly', () => {
    store.applyAutonomousHotfix('DB_LOCK');
    const failoverDb = store.readDbConfig();
    expect(failoverDb.mode).toBe('replica-failover');
    expect(failoverDb.circuitBreaker).toBe(true);

    store.resetTargetRepoToHealthy();
    expect(store.readDbConfig().mode).toBe('primary');
  });
});

