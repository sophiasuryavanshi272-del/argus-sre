import { randomInt } from 'node:crypto';
import express from 'express';
import { validateCheckoutPayload } from './validators.mjs';

/**
 * Builds the target e-commerce microservice Express router (/target/*) with strict input validation.
 */
export function createTargetRouter(store, ctx) {
  const router = express.Router();
  const { runtime } = ctx;

  router.get('/health', (_req, res) => {
    const t0 = performance.now();
    const dbCfg = store.readDbConfig();
    const latencyMs = Math.round(performance.now() - t0 + 8);
    runtime.endpointHealth.health = {
      status: 200,
      latencyMs,
      okCount: runtime.endpointHealth.health.okCount + 1,
      errCount: runtime.endpointHealth.health.errCount,
    };
    res.json({ ok: true, service: 'argus-target-commerce', dbMode: dbCfg.mode, latencyMs });
  });

  router.get('/orders', (_req, res) => {
    const t0 = performance.now();
    const authCfg = store.readAuthConfig();
    const dbCfg = store.readDbConfig();

    if (!authCfg.jwtIssuer || !authCfg.keyId) {
      const err = new Error('ERR_INVALID_AUTH_CONFIG: Missing jwtIssuer signing key in authConfig.json');
      runtime.endpointHealth.orders.status = 500;
      runtime.endpointHealth.orders.errCount += 1;
      runtime.endpointHealth.authGateway = { status: 'CORRUPTED', detail: 'Missing jwtIssuer / keyId' };
      return res.status(500).json({ error: err.message, stack: err.stack, endpoint: '/target/orders' });
    }
    runtime.endpointHealth.authGateway = { status: 'HEALTHY', detail: authCfg.keyId };

    if (runtime.dbLocked && dbCfg.mode === 'primary') {
      const errMsg = `ETIMEDOUT: Primary DB lock wait timeout exceeded on table "orders" (blocking PID ${runtime.dbLockPid})`;
      runtime.endpointHealth.orders.status = 503;
      runtime.endpointHealth.orders.errCount += 1;
      runtime.endpointHealth.primaryDb = { status: 'LOCKED', detail: `PID ${runtime.dbLockPid} deadlock` };
      return res.status(503).json({
        error: errMsg,
        stack: `Error: ${errMsg}\n    at queryOrders (target-repo/dbPool.js:44:11)`,
        endpoint: '/target/orders',
      });
    }

    runtime.endpointHealth.primaryDb = {
      status: dbCfg.mode === 'replica-failover' ? 'FAILOVER' : 'HEALTHY',
      detail: dbCfg.mode === 'replica-failover' ? dbCfg.replicaHost : dbCfg.primaryHost,
    };

    const orders = store.readOrders();
    const latencyMs = Math.round(performance.now() - t0 + 18);
    runtime.endpointHealth.orders = {
      status: 200,
      latencyMs,
      okCount: runtime.endpointHealth.orders.okCount + 1,
      errCount: runtime.endpointHealth.orders.errCount,
    };
    return res.json({ ok: true, dbMode: dbCfg.mode, orders: orders.slice(0, 6) });
  });

  router.post('/checkout', (req, res) => {
    const validation = validateCheckoutPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, error: validation.error, endpoint: '/target/checkout' });
    }

    const t0 = performance.now();
    try {
      const authCfg = store.readAuthConfig();
      if (!authCfg.jwtIssuer || !authCfg.keyId) {
        runtime.endpointHealth.authGateway = { status: 'CORRUPTED', detail: 'Missing jwtIssuer / keyId' };
        throw new Error('ERR_INVALID_AUTH_CONFIG: Missing jwtIssuer signing key in authConfig.json');
      }
      runtime.endpointHealth.authGateway = { status: 'HEALTHY', detail: authCfg.keyId };

      const dbCfg = store.readDbConfig();
      if (runtime.dbLocked && dbCfg.mode === 'primary') {
        runtime.endpointHealth.primaryDb = { status: 'LOCKED', detail: `PID ${runtime.dbLockPid} deadlock` };
        const err = new Error(
          `ETIMEDOUT: Primary DB lock wait timeout exceeded on table "orders" (blocking PID ${runtime.dbLockPid})`
        );
        err.statusCode = 503;
        throw err;
      }

      const { items, couponCode } = validation.value;
      const { calculateCheckout } = store.loadPricingModule();
      const quote = calculateCheckout(items, couponCode);

      const newOrder = store.appendOrder({
        id: `ORD-${randomInt(3000, 9999)}`,
        item: items[0]?.name || 'Cloud Seat',
        total: quote.total,
        status: dbCfg.mode === 'replica-failover' ? 'QUEUED_REPLICA' : 'PAID',
        createdAt: new Date().toISOString(),
      });

      const latencyMs = Math.round(performance.now() - t0 + 26);
      runtime.endpointHealth.checkout = {
        status: 200,
        latencyMs,
        okCount: runtime.endpointHealth.checkout.okCount + 1,
        errCount: runtime.endpointHealth.checkout.errCount,
      };

      return res.json({ ok: true, quote, order: newOrder, dbMode: dbCfg.mode, latencyMs });
    } catch (err) {
      const status = err.statusCode || 500;
      const latencyMs = Math.round(performance.now() - t0 + 95);
      runtime.endpointHealth.checkout = {
        status,
        latencyMs,
        okCount: runtime.endpointHealth.checkout.okCount,
        errCount: runtime.endpointHealth.checkout.errCount + 1,
      };
      return res.status(status).json({
        ok: false,
        error: err.message,
        stack: err.stack,
        endpoint: '/target/checkout',
      });
    }
  });

  return router;
}

