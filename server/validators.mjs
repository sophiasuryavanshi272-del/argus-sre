const COUPON_RE = /^[A-Za-z0-9_-]{1,24}$/;
const GIT_SHA_RE = /^[0-9a-f]{4,40}$/i;
const API_KEY_RE = /^[\x21-\x7E]{10,128}$/;

/**
 * Validates incoming checkout payloads and normalizes defaults safely.
 * Prevents negative prices, extreme quantities, and malformed coupon strings.
 */
export function validateCheckoutPayload(body) {
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    return { valid: false, error: 'Request body must be a JSON object' };
  }

  const raw = body || {};
  const items = raw.items ?? [{ name: 'Cloud API Pro', price: 49, qty: 2 }];

  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    return { valid: false, error: 'items must be a non-empty array of at most 20 items' };
  }

  const sanitizedItems = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Each checkout item must be an object' };
    }
    const price = Number(item.price);
    const qty = Number(item.qty);
    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
      return { valid: false, error: 'Item price must be a positive number <= 100000' };
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
      return { valid: false, error: 'Item qty must be an integer between 1 and 1000' };
    }
    const name = typeof item.name === 'string' && item.name.trim()
      ? item.name.trim().slice(0, 80)
      : 'Cloud SKU';
    sanitizedItems.push({ name, price, qty });
  }

  let couponCode = null;
  if (raw.couponCode !== undefined && raw.couponCode !== null && raw.couponCode !== '') {
    if (typeof raw.couponCode !== 'string' || !COUPON_RE.test(raw.couponCode.trim())) {
      return { valid: false, error: 'couponCode must be 1-24 alphanumeric, dash, or underscore characters' };
    }
    couponCode = raw.couponCode.trim();
  }

  return { valid: true, value: { items: sanitizedItems, couponCode } };
}

/**
 * Validates Mission Control settings updates without leaking or accepting unsafe key strings.
 */
export function validateSettingsPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Settings payload must be a JSON object' };
  }

  const updates = {};
  if (body.requireApproval !== undefined) {
    if (typeof body.requireApproval !== 'boolean') {
      return { valid: false, error: 'requireApproval must be a boolean' };
    }
    updates.requireApproval = body.requireApproval;
  }

  if (body.trafficPaused !== undefined) {
    if (typeof body.trafficPaused !== 'boolean') {
      return { valid: false, error: 'trafficPaused must be a boolean' };
    }
    updates.trafficPaused = body.trafficPaused;
  }

  if (body.geminiApiKey !== undefined) {
    if (typeof body.geminiApiKey !== 'string') {
      return { valid: false, error: 'geminiApiKey must be a string' };
    }
    const trimmed = body.geminiApiKey.trim();
    if (trimmed !== '' && !API_KEY_RE.test(trimmed)) {
      return { valid: false, error: 'geminiApiKey format is invalid' };
    }
    updates.geminiApiKey = trimmed;
  }

  return { valid: true, value: updates };
}

/**
 * Strictly validates a Git commit hash before passing it as a process argument.
 */
export function validateGitSha(sha) {
  if (typeof sha !== 'string' || !GIT_SHA_RE.test(sha.trim())) {
    throw new Error(`Invalid Git SHA format: ${String(sha)}`);
  }
  return sha.trim();
}

/**
 * Masks common secret/API-key patterns before storing or streaming logs.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED_TOKEN]');
}

/**
 * Creates a lightweight in-memory sliding-window rate limiter middleware to protect API routes.
 */
export function createRateLimiter({ windowMs = 60_000, max = 240 } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'local';
    const now = Date.now();
    const recent = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ ok: false, error: 'Too many requests, please slow down.' });
    }

    recent.push(now);
    buckets.set(key, recent);
    return next();
  };
}

