import { createCatalogueApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4002);

const { app } = createCatalogueApp();

app.listen(PORT, () => {
  console.log(`[catalogue-service] listening on http://localhost:${PORT}`);
});
