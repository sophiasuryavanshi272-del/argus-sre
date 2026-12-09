/**
 * Baseline and fault-injection source templates for the Git-backed target microservice.
 */
export const HEALTHY_PRICING_CJS = `// ARGUS Target Microservice - Checkout Pricing Engine
function calculateCheckout(items, couponCode, taxRate = 0.08) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cart must contain at least one item');
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const promos = { SAVE10: 0.10, VIP20: 0.20 };
  const cleanCode = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';
  const discountRate = promos[cleanCode] || 0;
  const discounted = subtotal * (1 - discountRate);
  const tax = Number((discounted * taxRate).toFixed(2));
  const total = Number((discounted + tax).toFixed(2));
  return { subtotal, discountRate, tax, total, currency: 'USD' };
}

module.exports = { calculateCheckout };
`;

export const BUGGY_PRICING_CJS = `// ARGUS Target Microservice - Checkout Pricing Engine
function calculateCheckout(items, couponCode, taxRate = 0.08) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cart must contain at least one item');
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const promos = { SAVE10: { discountPercent: 10 }, VIP20: { discountPercent: 20 } };
  // BUG: Unchecked property access crashes when couponCode is missing/unknown
  const appliedPromo = promos[couponCode.trim().toUpperCase()];
  const discountRate = Number(appliedPromo.discountPercent.toFixed(2)) / 100;
  const discounted = subtotal * (1 - discountRate);
  const tax = Number((discounted * taxRate).toFixed(2));
  const total = Number((discounted + tax).toFixed(2));
  return { subtotal, discountRate, tax, total, currency: 'USD' };
}

module.exports = { calculateCheckout };
`;

export const HEALTHY_AUTH_JSON = {
  jwtIssuer: 'https://auth.argus-commerce.internal',
  strictSignature: true,
  tokenTtlSeconds: 3600,
  keyId: 'kid-prod-2026-v3',
};

export const CORRUPTED_AUTH_JSON = {
  jwtIssuer: '',
  strictSignature: false,
  tokenTtlSeconds: 0,
  keyId: null,
};

export const HEALTHY_DB_CONFIG = {
  mode: 'primary',
  primaryHost: 'pg-primary-us-east:5432',
  replicaHost: 'pg-replica-eu-west:5432',
  maxPool: 50,
  timeoutMs: 1200,
  circuitBreaker: false,
};

export function createSeedOrders() {
  return [
    { id: 'ORD-2041', item: 'Enterprise Cloud Node', total: 149.04, status: 'PAID', createdAt: new Date(Date.now() - 180000).toISOString() },
    { id: 'ORD-2042', item: 'API Gateway Pro x3', total: 97.2, status: 'PAID', createdAt: new Date(Date.now() - 95000).toISOString() },
    { id: 'ORD-2043', item: 'Edge Telemetry Pack', total: 54.0, status: 'PAID', createdAt: new Date(Date.now() - 40000).toISOString() },
  ];
}

