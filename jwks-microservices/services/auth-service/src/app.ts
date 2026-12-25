import express, { type Express, type NextFunction, type Response } from 'express';
import {
  errorHandler,
  HttpError,
  requireRole,
  type AuthenticatedRequest,
} from '@jwks-ms/shared';
import { UserDummyDb, verifyPassword } from './db.js';
import { JwksManager, type JwksManagerOptions } from './jwksManager.js';

export interface AuthAppContext {
  app: Express;
  jwksManager: JwksManager;
  db: UserDummyDb;
}

export async function createAuthApp(options: JwksManagerOptions = {}): Promise<AuthAppContext> {
  const app = express();
  app.use(express.json());

  const jwksManager = new JwksManager(options);
  await jwksManager.init();
  const db = new UserDummyDb();

  const authenticateLocal = async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new HttpError(401, 'Missing or invalid Authorization header');
      }
      const token = authHeader.slice('Bearer '.length).trim();
      req.user = await jwksManager.verifyLocalToken(token);
      next();
    } catch (err) {
      if (err instanceof HttpError) {
        next(err);
        return;
      }
      next(new HttpError(401, 'Invalid or expired token'));
    }
  };

  app.get('/health', (_req, res) => {
    res.json({
      service: 'auth-service',
      status: 'ok',
      activeKid: jwksManager.getActiveKid(),
    });
  });

  // Standard JWKS endpoint served from the static public/.well-known/jwks.json file
  app.get('/.well-known/jwks.json', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.sendFile(jwksManager.publicJwksPath, { dotfiles: 'allow' });
  });

  app.post('/auth/register', async (req, res, next) => {
    try {
      const { email, password, name } = req.body ?? {};
      if (!email || !password || !name) {
        throw new HttpError(400, 'email, password, and name are required');
      }
      if (typeof password !== 'string' || password.length < 6) {
        throw new HttpError(400, 'password must be at least 6 characters');
      }
      if (db.findByEmail(String(email))) {
        throw new HttpError(409, 'Email already registered');
      }

      const user = db.createUser({
        email: String(email),
        name: String(name),
        password,
        role: 'user',
      });

      const accessToken = await jwksManager.signToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      res.status(201).json({
        user,
        accessToken,
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/auth/login', async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email || !password) {
        throw new HttpError(400, 'email and password are required');
      }

      const record = db.findByEmail(String(email));
      if (!record || !verifyPassword(String(password), record.passwordHash)) {
        throw new HttpError(401, 'Invalid email or password');
      }

      const user = db.toPublic(record);
      const accessToken = await jwksManager.signToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      res.json({
        user,
        accessToken,
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/auth/me', authenticateLocal, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // Live JWKS key rotation endpoint (admin only)
  app.post(
    '/auth/rotate-keys',
    authenticateLocal,
    requireRole('admin'),
    async (_req, res, next) => {
      try {
        const newKid = await jwksManager.rotateKey();
        res.json({
          message: 'Signing key rotated',
          activeKid: newKid,
          totalKeys: jwksManager.getJwks().keys.length,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(errorHandler);

  return { app, jwksManager, db };
}
