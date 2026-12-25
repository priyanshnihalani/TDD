import { createAuthApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4001);

const { app } = await createAuthApp();

app.listen(PORT, () => {
  console.log(`[auth-service] listening on http://localhost:${PORT}`);
  console.log(`[auth-service] JWKS endpoint: http://localhost:${PORT}/.well-known/jwks.json`);
});
