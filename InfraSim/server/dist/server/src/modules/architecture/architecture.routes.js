import { Router } from 'express';
import { getPrisma } from '../../utils/prismaClient.js';
export const architectureRouter = Router();
const memoryStore = new Map();
async function ensureDefaultProject(prisma) {
    const user = await prisma.user.upsert({
        where: { email: 'architect@infrasim.local' },
        update: {},
        create: { email: 'architect@infrasim.local', name: 'Lead Architect' },
    });
    let project = await prisma.project.findFirst({ where: { userId: user.id } });
    if (!project) {
        project = await prisma.project.create({
            data: { name: 'Core Backend Platform', userId: user.id },
        });
    }
    return project;
}
architectureRouter.get('/', async (_req, res) => {
    const prisma = getPrisma();
    if (prisma) {
        try {
            const rows = await prisma.architecture.findMany({ orderBy: { updatedAt: 'desc' } });
            const mapped = rows.map((r) => ({
                id: r.id,
                name: r.name,
                description: r.description ?? undefined,
                nodes: r.nodesJson,
                edges: r.edgesJson,
                updatedAt: r.updatedAt.toISOString(),
            }));
            res.json(mapped);
            return;
        }
        catch {
            // fallback to memory store
        }
    }
    res.json(Array.from(memoryStore.values()));
});
architectureRouter.post('/', async (req, res) => {
    const body = req.body;
    if (!body || !body.name || !Array.isArray(body.nodes) || !Array.isArray(body.edges)) {
        res.status(400).json({ error: 'Invalid architecture payload.' });
        return;
    }
    const prisma = getPrisma();
    if (prisma) {
        try {
            const project = await ensureDefaultProject(prisma);
            const saved = await prisma.architecture.upsert({
                where: { id: body.id || 'new-id' },
                update: {
                    name: body.name,
                    description: body.description,
                    nodesJson: body.nodes,
                    edgesJson: body.edges,
                },
                create: {
                    id: body.id || undefined,
                    name: body.name,
                    description: body.description,
                    projectId: project.id,
                    nodesJson: body.nodes,
                    edgesJson: body.edges,
                },
            });
            res.json({
                id: saved.id,
                name: saved.name,
                description: saved.description ?? undefined,
                nodes: saved.nodesJson,
                edges: saved.edgesJson,
                updatedAt: saved.updatedAt.toISOString(),
            });
            return;
        }
        catch {
            // fallback to memory
        }
    }
    const saved = {
        ...body,
        id: body.id || `arch-${Date.now()}`,
        updatedAt: new Date().toISOString(),
    };
    memoryStore.set(saved.id, saved);
    res.json(saved);
});
architectureRouter.delete('/:id', async (req, res) => {
    const { id } = req.params;
    const prisma = getPrisma();
    if (prisma) {
        try {
            await prisma.architecture.delete({ where: { id } });
            res.json({ deleted: true });
            return;
        }
        catch {
            // fallback
        }
    }
    memoryStore.delete(id);
    res.json({ deleted: true });
});
