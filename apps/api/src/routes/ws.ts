import type { FastifyInstance } from 'fastify';
import {
  authenticateWs,
  authenticateUnitMember,
  authenticateDrone,
  requireActor,
} from '../lib/auth.js';
import { trackClient } from '../lib/sockets.js';

export async function wsRoutes(app: FastifyInstance) {
  app.get(
    '/ws/drones',
    { preHandler: [authenticateWs, authenticateUnitMember], websocket: true },
    (socket, req) => {
      const actor = requireActor(req);

      if (!req.accessTokenExpiresAt) {
        throw new Error(
          'accessTokenExpiresAt is missing: authenticateWs must run first',
        );
      }

      trackClient(socket, {
        unitId: actor.unitId,
        accessTokenExpiresAt: req.accessTokenExpiresAt,
      });
    },
  );

  app.get(
    '/ws/drone-link',
    { preHandler: [authenticateDrone], websocket: true },
    (socket, req) => {
      if (!req.droneId) {
        throw new Error('droneId is missing: authenticateDrone must run first');
      }

      app.log.info({ droneId: req.droneId }, 'Drone connected');

      socket.on('close', () => {
        app.log.info({ droneId: req.droneId }, 'Drone disconnected');
      });

      socket.on('error', (err: Error) => {
        app.log.error({ err, droneId: req.droneId }, 'Drone link error');
      });
    },
  );
}
