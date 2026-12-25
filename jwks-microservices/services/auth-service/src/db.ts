import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { UserRole } from '@jwks-ms/shared';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export class UserDummyDb {
  private readonly usersByEmail = new Map<string, UserRecord>();

  constructor() {
    this.seed();
  }

  private seed(): void {
    this.createUser({
      email: 'admin@example.com',
      name: 'Admin User',
      password: 'admin123',
      role: 'admin',
    });
    this.createUser({
      email: 'user@example.com',
      name: 'Demo Customer',
      password: 'user123',
      role: 'user',
    });
  }

  findByEmail(email: string): UserRecord | undefined {
    return this.usersByEmail.get(email.toLowerCase());
  }

  createUser(input: { email: string; name: string; password: string; role?: UserRole }): PublicUser {
    const normalizedEmail = input.email.toLowerCase().trim();
    const record: UserRecord = {
      id: `usr-${randomUUID().slice(0, 8)}`,
      email: normalizedEmail,
      name: input.name.trim(),
      role: input.role ?? 'user',
      passwordHash: hashPassword(input.password),
      createdAt: new Date().toISOString(),
    };
    this.usersByEmail.set(normalizedEmail, record);
    return this.toPublic(record);
  }

  toPublic(user: UserRecord): PublicUser {
    const { passwordHash: _ignored, ...pub } = user;
    return pub;
  }
}
