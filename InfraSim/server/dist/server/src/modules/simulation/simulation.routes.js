import { Router } from 'express';
import { runSimulation } from '../../../shared/simulation-engine/index.js';
import { DEFAULT_PRICING_PROFILES } from '../../../shared/pricing-engine/index.js';
export function createSimulationRouter(io) {
    const router = Router();
    router.post('/run', (req, res) => {
        const { architectureId, architectureName, nodes, edges, trafficProfile, failures = [], pricingProfileId = 'generic', } = req.body;
        if (!Array.isArray(nodes) || !Array.isArray(edges) || !trafficProfile) {
            res.status(400).json({ error: 'nodes, edges, and trafficProfile are required.' });
            return;
        }
        const profile = DEFAULT_PRICING_PROFILES[pricingProfileId] ?? DEFAULT_PRICING_PROFILES.generic;
        const result = runSimulation({ id: architectureId, name: architectureName, nodes, edges }, trafficProfile, failures, profile);
        io.emit('simulation:completed', {
            simulationId: result.id,
            architectureName: result.architectureName,
            summary: result.summary,
        });
        res.json(result);
    });
    return router;
}
