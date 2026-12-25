import { Router } from 'express';
import { calculateArchitectureCost, DEFAULT_PRICING_PROFILES, } from '../../../shared/pricing-engine/index.js';
export const pricingRouter = Router();
pricingRouter.get('/profiles', (_req, res) => {
    res.json(Object.values(DEFAULT_PRICING_PROFILES));
});
pricingRouter.post('/estimate', (req, res) => {
    const { nodes, profileId = 'generic', avgRps = 0, avgPayloadKb = 12 } = req.body;
    if (!Array.isArray(nodes)) {
        res.status(400).json({ error: 'nodes array is required' });
        return;
    }
    const profile = DEFAULT_PRICING_PROFILES[profileId] ?? DEFAULT_PRICING_PROFILES.generic;
    const estimate = calculateArchitectureCost(nodes, profile, avgRps, avgPayloadKb);
    res.json(estimate);
});
