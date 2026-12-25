import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { HttpError } from './httpError.js';
import { JWT_CONFIG, type JwtUserPayload, type UserRole } from './types.js';

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
  accessToken?: string;
}

export interface JwksAuthOptions {
  jwksUrl: string;
  issuer?: string;
  audience?: string;
}

export function createJwksAuthMiddleware(options: JwksAuthOptions): RequestHandler {
  const jwks = createRemoteJWKSet(new URL(options.jwksUrl), {
    cooldownDuration: 0,
  });
  const issuer = options.issuer ?? JWT_CONFIG.ISSUER;
  const audience = options.audience ?? JWT_CONFIG.AUDIENCE;

  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new HttpError(401, 'Missing or invalid Authorization header');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new HttpError(401, 'Empty Bearer token');
      }

      const { payload } = await jwtVerify(token, jwks, {
        issuer,
        audience,
        algorithms: [JWT_CONFIG.ALGORITHM],
      });

      if (
        typeof payload.sub !== 'string' ||
        typeof payload.email !== 'string' ||
        (payload.role !== 'user' && payload.role !== 'admin')
      ) {
        throw new HttpError(401, 'Invalid token claims');
      }

      req.user = {
        sub: payload.sub,
        email: payload.email,
        role: payload.role,
        iss: payload.iss,
        aud: payload.aud,
        iat: payload.iat,
        exp: payload.exp,
      };
      req.accessToken = token;

      next();
    } catch (err) {
      if (err instanceof HttpError) {
        next(err);
        return;
      }
      next(new HttpError(401, 'Invalid or expired token'));
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new HttpError(401, 'Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new HttpError(403, `Forbidden: requires role ${allowedRoles.join(' or ')}`));
      return;
    }

    next();
  };
}
