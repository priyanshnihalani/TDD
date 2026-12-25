import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  exportJWK,
  exportPKCS8,
  exportSPKI,
  generateKeyPair,
  importPKCS8,
  importSPKI,
  jwtVerify,
  SignJWT,
  type JWK,
  type KeyLike,
} from 'jose';
import { JWT_CONFIG, type JwtUserPayload } from '@jwks-ms/shared';

interface KeyEntry {
  kid: string;
  publicKey: KeyLike;
  privateKey: KeyLike;
  publicJwk: JWK;
  publicPem: string;
  privatePem: string;
  createdAt: string;
}

interface StoredKeyMeta {
  kid: string;
  privateKeyFile: string;
  publicKeyFile: string;
  createdAt: string;
}

export interface JwksManagerOptions {
  maxKeys?: number;
  keysDir?: string;
  publicDir?: string;
}

const SERVICE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export class JwksManager {
  private keys: KeyEntry[] = [];
  private readonly maxKeys: number;
  public readonly keysDir: string;
  public readonly keysIndexPath: string;
  public readonly activePrivatePemPath: string;
  public readonly activePublicPemPath: string;
  public readonly publicJwksPath: string;

  constructor(options: JwksManagerOptions = {}) {
    this.maxKeys = options.maxKeys ?? 3;
    this.keysDir = options.keysDir ?? path.join(SERVICE_ROOT, '.keys');
    const publicDir = options.publicDir ?? path.join(SERVICE_ROOT, 'public');

    this.keysIndexPath = path.join(this.keysDir, 'keys.json');
    this.activePrivatePemPath = path.join(this.keysDir, 'private.pem');
    this.activePublicPemPath = path.join(this.keysDir, 'public.pem');
    this.publicJwksPath = path.join(publicDir, '.well-known', 'jwks.json');
  }

  async init(): Promise<void> {
    if (existsSync(this.keysIndexPath)) {
      const raw = readFileSync(this.keysIndexPath, 'utf-8');
      const parsed = JSON.parse(raw) as { keys?: StoredKeyMeta[] };
      if (Array.isArray(parsed.keys) && parsed.keys.length > 0) {
        this.keys = await Promise.all(
          parsed.keys.map(async (meta) => {
            const privatePem = readFileSync(path.join(this.keysDir, meta.privateKeyFile), 'utf-8');
            const publicPem = readFileSync(path.join(this.keysDir, meta.publicKeyFile), 'utf-8');
            const privateKey = (await importPKCS8(privatePem, JWT_CONFIG.ALGORITHM)) as KeyLike;
            const publicKey = (await importSPKI(publicPem, JWT_CONFIG.ALGORITHM)) as KeyLike;
            const exportedPublic = await exportJWK(publicKey);

            return {
              kid: meta.kid,
              publicKey,
              privateKey,
              publicPem,
              privatePem,
              createdAt: meta.createdAt,
              publicJwk: {
                ...exportedPublic,
                kid: meta.kid,
                use: 'sig',
                alg: JWT_CONFIG.ALGORITHM,
              },
            };
          })
        );
        this.persistFiles();
        return;
      }
    }

    await this.rotateKey();
  }

  async rotateKey(): Promise<string> {
    const { publicKey, privateKey } = await generateKeyPair(JWT_CONFIG.ALGORITHM, {
      extractable: true,
    });
    const kid = `key-${randomUUID().slice(0, 8)}`;

    const publicPem = await exportSPKI(publicKey);
    const privatePem = await exportPKCS8(privateKey);
    const exportedPublic = await exportJWK(publicKey);

    const publicJwk: JWK = {
      ...exportedPublic,
      kid,
      use: 'sig',
      alg: JWT_CONFIG.ALGORITHM,
    };

    this.keys.unshift({
      kid,
      publicKey,
      privateKey,
      publicJwk,
      publicPem,
      privatePem,
      createdAt: new Date().toISOString(),
    });

    if (this.keys.length > this.maxKeys) {
      this.keys = this.keys.slice(0, this.maxKeys);
    }

    this.persistFiles();
    return kid;
  }

  private persistFiles(): void {
    mkdirSync(this.keysDir, { recursive: true });
    mkdirSync(path.dirname(this.publicJwksPath), { recursive: true });

    const metaList: StoredKeyMeta[] = this.keys.map((entry) => {
      const privateKeyFile = `${entry.kid}.private.pem`;
      const publicKeyFile = `${entry.kid}.public.pem`;

      writeFileSync(path.join(this.keysDir, privateKeyFile), entry.privatePem, 'utf-8');
      writeFileSync(path.join(this.keysDir, publicKeyFile), entry.publicPem, 'utf-8');

      return {
        kid: entry.kid,
        privateKeyFile,
        publicKeyFile,
        createdAt: entry.createdAt,
      };
    });

    // Also write active private.pem and public.pem for convenience
    const active = this.keys[0];
    if (active) {
      writeFileSync(this.activePrivatePemPath, active.privatePem, 'utf-8');
      writeFileSync(this.activePublicPemPath, active.publicPem, 'utf-8');
    }

    writeFileSync(this.keysIndexPath, JSON.stringify({ keys: metaList }, null, 2), 'utf-8');

    const publicPayload = this.getJwks();
    writeFileSync(this.publicJwksPath, JSON.stringify(publicPayload, null, 2), 'utf-8');
  }

  getActiveKid(): string {
    const active = this.keys[0];
    if (!active) {
      throw new Error('JWKS Manager not initialized');
    }
    return active.kid;
  }

  getJwks(): { keys: JWK[] } {
    return {
      keys: this.keys.map((k) => k.publicJwk),
    };
  }

  async signToken(
    payload: Omit<JwtUserPayload, 'iss' | 'aud' | 'iat' | 'exp'>,
    expiresIn = '1h'
  ): Promise<string> {
    const active = this.keys[0];
    if (!active) {
      throw new Error('JWKS Manager not initialized');
    }

    return new SignJWT({
      email: payload.email,
      role: payload.role,
    })
      .setProtectedHeader({ alg: JWT_CONFIG.ALGORITHM, kid: active.kid })
      .setSubject(payload.sub)
      .setIssuer(JWT_CONFIG.ISSUER)
      .setAudience(JWT_CONFIG.AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(expiresIn)
      .sign(active.privateKey);
  }

  async verifyLocalToken(token: string): Promise<JwtUserPayload> {
    for (const entry of this.keys) {
      try {
        const { payload } = await jwtVerify(token, entry.publicKey, {
          issuer: JWT_CONFIG.ISSUER,
          audience: JWT_CONFIG.AUDIENCE,
          algorithms: [JWT_CONFIG.ALGORITHM],
        });
        return {
          sub: String(payload.sub),
          email: String(payload.email),
          role: payload.role as JwtUserPayload['role'],
          iss: payload.iss,
          aud: payload.aud,
          iat: payload.iat,
          exp: payload.exp,
        };
      } catch {
        // Try next key in JWKS
      }
    }
    throw new Error('Invalid or expired token');
  }
}
