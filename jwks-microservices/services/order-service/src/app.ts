import express, { type Express } from 'express';
import {
  createJwksAuthMiddleware,
  errorHandler,
  HttpError,
  requireRole,
  type AuthenticatedRequest,
  type OrderItem,
  type OrderStatus,
} from '@jwks-ms/shared';
import { OrderDummyDb } from './db.js';

export interface OrderAppOptions {
  jwksUrl?: string;
  catalogueUrl?: string;
}

export interface OrderAppContext {
  app: Express;
  db: OrderDummyDb;
}

const VALID_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'PENDING',
  'CONFIRMED',
  'SHIPPED',
  'CANCELLED',
]);

export function createOrderApp(options: OrderAppOptions = {}): OrderAppContext {
  const app = express();
  app.use(express.json());

  const jwksUrl =
    options.jwksUrl ?? process.env.JWKS_URL ?? 'http://localhost:4001/.well-known/jwks.json';
  const catalogueUrl =
    options.catalogueUrl ?? process.env.CATALOGUE_URL ?? 'http://localhost:4002';

  const authenticate = createJwksAuthMiddleware({ jwksUrl });
  const db = new OrderDummyDb();

  app.get('/health', (_req, res) => {
    res.json({
      service: 'order-service',
      status: 'ok',
      jwksUrl,
      catalogueUrl,
    });
  });

  app.get('/orders', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const orders = user.role === 'admin' ? db.listAll() : db.listByUser(user.sub);
    res.json({ orders });
  });

  app.get('/orders/:id', authenticate, (req: AuthenticatedRequest, res, next) => {
    const order = db.getById(String(req.params.id));
    if (!order) {
      next(new HttpError(404, 'Order not found'));
      return;
    }

    const user = req.user!;
    if (user.role !== 'admin' && order.userId !== user.sub) {
      next(new HttpError(403, 'Forbidden: cannot access another user order'));
      return;
    }

    res.json({ order });
  });

  app.post('/orders', authenticate, async (req: AuthenticatedRequest, res, next) => {
    try {
      const items = req.body?.items;
      if (!Array.isArray(items) || items.length === 0) {
        throw new HttpError(400, 'items array is required');
      }

      // Call catalogue-service to validate products and reserve stock, forwarding the user JWT
      const reserveRes = await fetch(`${catalogueUrl}/catalogue/products/reserve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${req.accessToken}`,
        },
        body: JSON.stringify({ items }),
      });

      const reserveBody = (await reserveRes.json().catch(() => ({}))) as {
        items?: OrderItem[];
        error?: string;
      };

      if (!reserveRes.ok) {
        throw new HttpError(
          reserveRes.status,
          reserveBody.error ?? 'Failed to reserve items from catalogue-service'
        );
      }

      const reservedItems = reserveBody.items ?? [];
      const totalAmount = Number(
        reservedItems
          .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
          .toFixed(2)
      );

      const user = req.user!;
      const order = db.create({
        userId: user.sub,
        userEmail: user.email,
        items: reservedItems,
        totalAmount,
      });

      res.status(201).json({ order });
    } catch (err) {
      next(err);
    }
  });

  app.patch(
    '/orders/:id/status',
    authenticate,
    requireRole('admin'),
    (req, res, next) => {
      try {
        const status = req.body?.status as OrderStatus;
        if (!VALID_STATUSES.has(status)) {
          throw new HttpError(
            400,
            `Invalid status. Must be one of: ${Array.from(VALID_STATUSES).join(', ')}`
          );
        }

        const updated = db.updateStatus(String(req.params.id), status);
        if (!updated) {
          throw new HttpError(404, 'Order not found');
        }

        res.json({ order: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(errorHandler);

  return { app, db };
}
