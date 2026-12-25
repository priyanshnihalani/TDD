import express, { type Express } from 'express';
import {
  createJwksAuthMiddleware,
  errorHandler,
  HttpError,
  requireRole,
} from '@jwks-ms/shared';
import { CatalogueDummyDb } from './db.js';

export interface CatalogueAppOptions {
  jwksUrl?: string;
}

export interface CatalogueAppContext {
  app: Express;
  db: CatalogueDummyDb;
}

export function createCatalogueApp(options: CatalogueAppOptions = {}): CatalogueAppContext {
  const app = express();
  app.use(express.json());

  const jwksUrl =
    options.jwksUrl ?? process.env.JWKS_URL ?? 'http://localhost:4001/.well-known/jwks.json';

  const authenticate = createJwksAuthMiddleware({ jwksUrl });
  const db = new CatalogueDummyDb();

  app.get('/health', (_req, res) => {
    res.json({
      service: 'catalogue-service',
      status: 'ok',
      jwksUrl,
    });
  });

  // Public read endpoints
  app.get('/catalogue/products', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json({ products: db.list(category) });
  });

  app.get('/catalogue/products/:id', (req, res, next) => {
    const product = db.getById(req.params.id);
    if (!product) {
      next(new HttpError(404, 'Product not found'));
      return;
    }
    res.json({ product });
  });

  // Protected write endpoints (admin only)
  app.post(
    '/catalogue/products',
    authenticate,
    requireRole('admin'),
    (req, res, next) => {
      try {
        const { name, description, price, stock, category } = req.body ?? {};
        if (!name || typeof price !== 'number' || typeof stock !== 'number' || !category) {
          throw new HttpError(400, 'name, price (number), stock (number), and category are required');
        }
        if (price < 0 || stock < 0) {
          throw new HttpError(400, 'price and stock must be non-negative');
        }

        const product = db.create({
          name: String(name),
          description: String(description ?? ''),
          price,
          stock,
          category: String(category),
        });

        res.status(201).json({ product });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/catalogue/products/:id',
    authenticate,
    requireRole('admin'),
    (req, res, next) => {
      try {
        const updated = db.update(String(req.params.id), req.body ?? {});
        if (!updated) {
          throw new HttpError(404, 'Product not found');
          return;
        }
        res.json({ product: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/catalogue/products/:id',
    authenticate,
    requireRole('admin'),
    (req, res, next) => {
      const deleted = db.delete(String(req.params.id));
      if (!deleted) {
        next(new HttpError(404, 'Product not found'));
        return;
      }
      res.status(204).send();
    }
  );

  // Authenticated stock reservation endpoint used by order-service
  app.post('/catalogue/products/reserve', authenticate, (req, res, next) => {
    try {
      const reservedItems = db.reserveStock(req.body?.items);
      res.json({ items: reservedItems });
    } catch (err) {
      next(err);
    }
  });

  app.use(errorHandler);

  return { app, db };
}
