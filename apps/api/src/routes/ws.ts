import type { FastifyInstance } from 'fastify';
import {
  authenticateWs,
  authenticateUnitMember,
  authenticateDrone,
  requireActor,
} from '../lib/auth.js';
import { DroneTelemetryMessageSchema } from '@uav/shared';
import { ingestTelemetryService } from '../services/ingestTelemetryService.js';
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
      const { droneId } = req;
      if (!droneId) {
        throw new Error('droneId is missing: authenticateDrone must run first');
      }

      socket.on('message', async (data) => {
        try {
          const parsedData = JSON.parse(data.toString());
          const result = DroneTelemetryMessageSchema.safeParse(parsedData);
          if (!result.success) {
            app.log.warn(
              { err: result.error, droneId },
              'Invalid telemetry message',
            );
            return;
          }

          await ingestTelemetryService(droneId, result.data);
        } catch (err) {
          app.log.error({ err, droneId }, 'Telemetry ingest failed');
        }
      });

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
