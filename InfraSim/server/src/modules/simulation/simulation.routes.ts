import { Router } from 'express';
import type { Server as SocketServer } from 'socket.io';
import { runSimulation } from '../../../../shared/simulation-engine';
import { DEFAULT_PRICING_PROFILES } from '../../../../shared/pricing-engine';
import type {
  InfraEdge,
  InfraNode,
  InjectedFailure,
  PricingProviderId,
  TrafficProfile,
} from '../../../../shared/types';

export function createSimulationRouter(io: SocketServer) {
  const router = Router();

  router.post('/run', (req, res) => {
    const {
      architectureId,
      architectureName,
      nodes,
      edges,
      trafficProfile,
      failures = [],
      pricingProfileId = 'generic',
    } = req.body as {
      architectureId?: string;
      architectureName?: string;
      nodes: InfraNode[];
      edges: InfraEdge[];
      trafficProfile: TrafficProfile;
      failures?: InjectedFailure[];
      pricingProfileId?: PricingProviderId;
    };

    if (!Array.isArray(nodes) || !Array.isArray(edges) || !trafficProfile) {
      res.status(400).json({ error: 'nodes, edges, and trafficProfile are required.' });
      return;
    }

    const profile =
      DEFAULT_PRICING_PROFILES[pricingProfileId] ?? DEFAULT_PRICING_PROFILES.generic;
    const result = runSimulation(
      { id: architectureId, name: architectureName, nodes, edges },
      trafficProfile,
      failures,
      profile
    );

    io.emit('simulation:completed', {
      simulationId: result.id,
      architectureName: result.architectureName,
      summary: result.summary,
    });

    res.json(result);
  });

  return router;
}
