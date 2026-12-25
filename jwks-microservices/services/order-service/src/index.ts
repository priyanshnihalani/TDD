import { createOrderApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4003);

const { app } = createOrderApp();

app.listen(PORT, () => {
  console.log(`[order-service] listening on http://localhost:${PORT}`);
});
