import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  authenticate,
  authenticateUnitMember,
  requireActor,
} from '../lib/auth.js';
import type { FastifyInstance } from 'fastify';
import {
  assignMission,
  replaceWaypointsService,
  completeMissionService,
  abortMissionService,
  startMissionService,
  restoreMissionService,
  unassignMission,
  terminateMissionService,
  createMissionService,
} from '../services/missionService.js';
import {
  MISSION_NAME_MAX_LENGTH,
  type MissionRejectionReason,
} from '@uav/shared';
import { mapMissions } from '../lib/mappers.js';

const AssignSchema = z.object({
  droneId: z.string(),
});

const UnassignSchema = z.object({
  droneId: z.string(),
});

const WaypointsSchema = z
  .array(
    z.object({
      lng: z.number().min(-180).max(180),
      lat: z.number().min(-90).max(90),
    }),
  )
  .nonempty();

const NewMissionSchema = z.object({
  name: z.string().trim().min(1).max(MISSION_NAME_MAX_LENGTH),
});

function statusFor(reason: MissionRejectionReason): number {
  if (
    reason.code === 'MISSION_NOT_FOUND' ||
    reason.code === 'DRONE_NOT_FOUND'
  ) {
    return 404;
  }

  return 409;
}

export async function missionRoutes(app: FastifyInstance) {
  app.get(
    '/missions',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req) => {
      const actor = requireActor(req);

      const missions = await prisma.mission.findMany({
        where: { unitId: actor.unitId },
        orderBy: { createdAt: 'desc' },
        include: { waypoints: { orderBy: { order: 'asc' } } },
      });

      return mapMissions(missions);
    },
  );

  app.post(
    '/missions',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const parsed = NewMissionSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send(z.flattenError(parsed.error));
      }

      const { name } = parsed.data;

      const actor = requireActor(req);
      const result = await createMissionService(name, actor);

      return reply.code(201).send(result);
    },
  );

  app.post(
    '/missions/:id/assign',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const parsed = AssignSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send(z.flattenError(parsed.error));
      }

      const { droneId } = parsed.data;
      const actor = requireActor(req);
      const result = await assignMission(id, droneId, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/unassign',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const parsed = UnassignSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send(z.flattenError(parsed.error));
      }

      const { droneId } = parsed.data;
      const actor = requireActor(req);
      const result = await unassignMission(id, droneId, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.put(
    '/missions/:id/waypoints',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const parsed = WaypointsSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send(z.flattenError(parsed.error));
      }

      const actor = requireActor(req);
      const result = await replaceWaypointsService(id, parsed.data, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/start',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const actor = requireActor(req);
      const result = await startMissionService(id, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/abort',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const actor = requireActor(req);
      const result = await abortMissionService(id, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/restore',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const actor = requireActor(req);
      const result = await restoreMissionService(id, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/complete',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const actor = requireActor(req);
      const result = await completeMissionService(id, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );

  app.post(
    '/missions/:id/terminate',
    { preHandler: [authenticate, authenticateUnitMember] },
    async (req, reply) => {
      const { id } = req.params as { id: string };

      const actor = requireActor(req);
      const result = await terminateMissionService(id, actor);
      if (result.status === 'rejected') {
        return reply.code(statusFor(result.reason)).send(result);
      }

      return reply.send(result);
    },
  );
}
