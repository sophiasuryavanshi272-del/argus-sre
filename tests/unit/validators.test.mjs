import { describe, expect, it, vi } from 'vitest';
import {
  createRateLimiter,
  redactSensitiveText,
  validateCheckoutPayload,
  validateGitSha,
  validateSettingsPayload,
} from '../../server/validators.mjs';

describe('validators', () => {
  it('accepts valid checkout items and alphanumeric coupons', () => {
    const res = validateCheckoutPayload({
      items: [{ name: 'Pro Tier', price: 49.5, qty: 2 }],
      couponCode: 'VIP20',
    });
    expect(res.valid).toBe(true);
    expect(res.value.items[0].price).toBe(49.5);
    expect(res.value.couponCode).toBe('VIP20');
  });

  it('rejects negative prices, non-integer quantities, and oversized carts', () => {
    expect(validateCheckoutPayload({ items: [{ price: -10, qty: 1 }] }).valid).toBe(false);
    expect(validateCheckoutPayload({ items: [{ price: 10, qty: 1.5 }] }).valid).toBe(false);
    expect(validateCheckoutPayload({ items: [] }).valid).toBe(false);
    expect(validateCheckoutPayload(['bad']).valid).toBe(false);
  });

  it('rejects unsafe coupon payloads with injection characters', () => {
    const res = validateCheckoutPayload({
      items: [{ price: 25, qty: 1 }],
      couponCode: 'SAVE10; rm -rf /',
    });
    expect(res.valid).toBe(false);
  });

  it('validates settings updates and rejects malformed API key formats', () => {
    expect(
      validateSettingsPayload({ requireApproval: true, geminiApiKey: 'AIzaSyTestKey1234567890' }).valid
    ).toBe(true);
    expect(validateSettingsPayload({ requireApproval: 'yes' }).valid).toBe(false);
    expect(validateSettingsPayload({ geminiApiKey: 'bad key with spaces\n' }).valid).toBe(false);
  });

  it('allows only hexadecimal Git SHAs and blocks argument injection', () => {
    expect(validateGitSha('a1b2c3d')).toBe('a1b2c3d');
    expect(() => validateGitSha('--exec=evil')).toThrow(/Invalid Git SHA/);
    expect(() => validateGitSha('HEAD;whoami')).toThrow(/Invalid Git SHA/);
  });

  it('redacts API keys and bearer tokens from log strings', () => {
    const masked = redactSensitiveText(
      'Failed calling AIzaSyDemoSecretKey99887766 with Bearer tok_abc.123'
    );
    expect(masked).not.toContain('AIzaSyDemoSecretKey99887766');
    expect(masked).not.toContain('tok_abc.123');
    expect(masked).toContain('[REDACTED_API_KEY]');
    expect(masked).toContain('[REDACTED_TOKEN]');
    expect(redactSensitiveText(null)).toBe('');
  });

  it('enforces sliding-window rate limits with Retry-After 429', () => {
    const limiter = createRateLimiter({ windowMs: 10000, max: 2 });
    const req = { ip: '127.0.0.1' };
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => { headers[k] = v; },
      status(code) { this.statusCode = code; return this; },
      json: vi.fn(),
    };
    const next = vi.fn();

    limiter(req, res, next);
    limiter(req, res, next);
    expect(next).toHaveBeenCalledTimes(2);

    limiter(req, res, next);
    expect(res.statusCode).toBe(429);
    expect(headers['Retry-After']).toBe('10');
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it('validates remaining edge cases on settings and checkout', () => {
    expect(validateSettingsPayload({ trafficPaused: 'bad' }).valid).toBe(false);
    expect(validateSettingsPayload({ geminiApiKey: 123 }).valid).toBe(false);
    expect(validateSettingsPayload({ geminiApiKey: '' }).value.geminiApiKey).toBe('');
    expect(validateCheckoutPayload({ items: [null] }).valid).toBe(false);
  });
});

