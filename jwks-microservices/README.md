# JWKS Microservices (Node + TypeScript)

A Node.js + TypeScript microservices project demonstrating **JSON Web Key Set (JWKS)** asymmetric (`RS256`) JWT authentication across three services with dummy in-memory databases:

- **Auth Service** (`services/auth-service`, port `4001`): Manages users, signs `RS256` JWTs with `kid` headers, exposes `/.well-known/jwks.json`, and supports live key rotation.
- **Catalogue Service** (`services/catalogue-service`, port `4002`): Manages product inventory. Public reads, admin-only writes, and authenticated stock reservation.
- **Order Service** (`services/order-service`, port `4003`): Creates and lists customer orders, verifying JWTs via the Auth Service JWKS endpoint and reserving stock from the Catalogue Service.
- **Shared Package** (`packages/shared`): Shared domain types, HTTP error handling, and `createJwksAuthMiddleware` using `jose` (`createRemoteJWKSet` + `jwtVerify`).

## Architecture

```text
Client
  ├── POST /auth/login ──────────────► auth-service (:4001)  [RS256 Private Key]
  │                                       ▲
  │   GET /.well-known/jwks.json ─────────┼───────┐
  │                                       │       │
  ├── GET/POST /catalogue/products ──► catalogue-service (:4002)
  │                                       ▲
  └── POST /orders ──────────────────► order-service (:4003)
                                          └── POST /catalogue/products/reserve
```

## Quick Start

```bash
npm install
npm run dev
```

Or run services individually:

```bash
npm run dev:auth
npm run dev:catalogue
npm run dev:order
```

## Seeded Dummy Credentials

| Email | Password | Role |
|---|---|---|
| `admin@example.com` | `admin123` | `admin` |
| `user@example.com` | `user123` | `user` |

## Testing & Typecheck

```bash
npm run typecheck
npm test
```
