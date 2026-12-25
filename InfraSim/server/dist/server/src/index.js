import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { env } from './config/env.js';
import { initDatabase } from './utils/prismaClient.js';
import { architectureRouter } from './modules/architecture/architecture.routes.js';
import { createSimulationRouter } from './modules/simulation/simulation.routes.js';
import { pricingRouter } from './modules/pricing/pricing.routes.js';
import { aiReviewerRouter } from './modules/ai-reviewer/aiReviewer.routes.js';
const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, {
    cors: { origin: '*' },
});
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'infrasim-server' });
});
app.use('/api/architectures', architectureRouter);
app.use('/api/simulations', createSimulationRouter(io));
app.use('/api/pricing', pricingRouter);
app.use('/api/ai-reviewer', aiReviewerRouter);
io.on('connection', (socket) => {
    socket.emit('connected', { message: 'InfraSim Socket.IO connected' });
});
async function start() {
    const dbReady = await initDatabase();
    console.log(dbReady
        ? '[InfraSim] Connected to PostgreSQL via Prisma'
        : '[InfraSim] PostgreSQL unavailable — running with in-memory fallback store');
    server.listen(env.port, () => {
        console.log(`[InfraSim] Server listening on http://localhost:${env.port}`);
    });
}
void start();
