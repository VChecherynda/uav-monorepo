import {
  type AssignResult,
  type UnassignResult,
  type ReplaceWaypointsResult,
  type StartMissionServiceResult,
  type AbortMissionServiceResult,
  type RestoreMissionServiceResult,
  type CompleteMissionServiceResult,
  type Coordinate,
  type MissionRejectionReason,
  GeofenceSchema,
  MissionStatusSchema,
  type RejectedDrone,
  type TerminateMissionServiceResult,
  type Mission,
  type CreateMissionResult,
} from '@uav/shared';
import {
  assignDrone,
  startMission,
  abortMission,
  completeMission,
  canReplaceWaypoints,
  restoreMission,
  unassignDrone,
  terminateMission,
  buildNewMission,
} from '../domain/mission.js';
import {
  mapMission,
  mapDrone,
  mapWaypoints,
  mapDrones,
} from '../lib/mappers.js';
import { prisma } from '../lib/prisma.js';
import { sendCommandService } from './sendCommandService.js';
import type { Actor } from '../domain/actor.js';
import type { Prisma } from '@prisma/client';

class MissionRejectedError extends Error {
  constructor(public reason: MissionRejectionReason) {
    super(reason.message);
  }
}

async function lockMissionRow(
  tx: Prisma.TransactionClient,
  missionId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Mission" WHERE id = ${missionId} FOR UPDATE`;
}

export async function assignMission(
  missionId: string,
  droneId: string,
  actor: Actor,
): Promise<AssignResult> {
  try {
    const updatedDrone = await prisma.$transaction(async (tx) => {
      await lockMissionRow(tx, missionId);

      const missionRow = await tx.mission.findUnique({
        where: { id: missionId },
      });
      if (!missionRow) {
        throw new MissionRejectedError({
          code: 'MISSION_NOT_FOUND',
          message: 'Mission not found',
        });
      }

      const droneRow = await tx.drone.findUnique({
        where: { id: droneId },
      });
      if (!droneRow) {
        throw new MissionRejectedError({
          code: 'DRONE_NOT_FOUND',
          message: 'Drone not found',
        });
      }

      const nextDrone = assignDrone(
        {
          status: MissionStatusSchema.parse(missionRow.status),
          unitId: missionRow.unitId,
        },
        mapDrone(droneRow),
        actor,
      );
      if (nextDrone.status === 'rejected') {
        throw new MissionRejectedError(nextDrone.reason);
      }

      const updatedDrone = await tx.drone.update({
        where: {
          id: droneId,
        },
        data: {
          missionId,
        },
      });

      return updatedDrone;
    });

    return {
      status: 'success',
      drone: mapDrone(updatedDrone),
    };
  } catch (e) {
    if (e instanceof MissionRejectedError) {
      return { status: 'rejected', reason: e.reason };
    }

    throw e;
  }
}

export async function unassignMission(
  missionId: string,
  droneId: string,
  actor: Actor,
): Promise<UnassignResult> {
  try {
    const updatedDrone = await prisma.$transaction(async (tx) => {
      await lockMissionRow(tx, missionId);

      const missionRow = await tx.mission.findUnique({
        where: { id: missionId },
      });
      if (!missionRow) {
        throw new MissionRejectedError({
          code: 'MISSION_NOT_FOUND',
          message: 'Mission not found',
        });
      }

      const droneRow = await tx.drone.findUnique({
        where: { id: droneId },
      });
      if (!droneRow) {
        throw new MissionRejectedError({
          code: 'DRONE_NOT_FOUND',
          message: 'Drone not found',
        });
      }

      const nextDrone = unassignDrone(
        {
          id: missionRow.id,
          unitId: missionRow.unitId,
          status: MissionStatusSchema.parse(missionRow.status),
        },
        mapDrone(droneRow),
        actor,
      );
      if (nextDrone.status === 'rejected') {
        throw new MissionRejectedError(nextDrone.reason);
      }

      return await tx.drone.update({
        where: {
          id: droneId,
        },
        data: {
          missionId: null,
        },
      });
    });

    return {
      status: 'success',
      drone: mapDrone(updatedDrone),
    };
  } catch (e) {
    if (e instanceof MissionRejectedError) {
      return { status: 'rejected', reason: e.reason };
    }

    throw e;
  }
}

export async function replaceWaypointsService(
  missionId: string,
  waypoints: Coordinate[],
  actor: Actor,
): Promise<ReplaceWaypointsResult> {
  try {
    const { mission, savedWaypoints } = await prisma.$transaction(
      async (tx) => {
        const missionRow = await tx.mission.findUnique({
          where: { id: missionId },
          include: { waypoints: { orderBy: { order: 'asc' } } },
        });
        if (!missionRow) {
          throw new MissionRejectedError({
            code: 'MISSION_NOT_FOUND',
            message: 'Mission not found',
          });
        }

        const next = canReplaceWaypoints(mapMission(missionRow), actor);
        if (next.status === 'rejected') {
          throw new MissionRejectedError(next.reason);
        }

        await tx.waypoint.deleteMany({ where: { missionId } });
        const savedWaypoints = await tx.waypoint.createManyAndReturn({
          data: waypoints.map((w, idx) => ({ missionId, order: idx, ...w })),
        });

        return { mission: mapMission(missionRow), savedWaypoints };
      },
    );

    return {
      status: 'success',
      mission: { ...mission, waypoints: mapWaypoints(savedWaypoints) },
    };
  } catch (e) {
    if (e instanceof MissionRejectedError) {
      return { status: 'rejected', reason: e.reason };
    }

    throw e;
  }
}

export async function startMissionService(
  missionId: string,
  actor: Actor,
): Promise<StartMissionServiceResult> {
  try {
    const { updatedMission, droneRows } = await prisma.$transaction(
      async (tx) => {
        await lockMissionRow(tx, missionId);

        const missionRow = await tx.mission.findUnique({
          where: { id: missionId },
          include: { waypoints: { orderBy: { order: 'asc' } } },
        });
        if (!missionRow) {
          throw new MissionRejectedError({
            code: 'MISSION_NOT_FOUND',
            message: 'Mission not found',
          });
        }
        const droneRows = await tx.drone.findMany({ where: { missionId } });
        const zoneRows = await tx.geofence.findMany();
        const zones = GeofenceSchema.array().parse(zoneRows);
        if (!zones.length) {
          throw new Error('No geofences in database');
        }

        const next = startMission(
          mapMission(missionRow),
          mapDrones(droneRows),
          zones,
          actor,
        );

        if (next.status === 'rejected') {
          throw new MissionRejectedError(next.reason);
        }

        const updatedMission = await tx.mission.update({
          where: { id: missionId },
          include: { waypoints: { orderBy: { order: 'asc' } } },
          data: next.mission,
        });

        return {
          updatedMission,
          droneRows,
        };
      },
    );

    const rejected: RejectedDrone[] = [];

    for (const droneRow of droneRows) {
      const result = await sendCommandService(
        mapDrone(droneRow),
        'start-mission',
      );

      if (result.status === 'rejected') {
        rejected.push({ droneId: droneRow.id, reason: result.reason });
      }
    }

    return {
      status: 'success',
      mission: mapMission(updatedMission),
      rejected,
    };
  } catch (e) {
    if (e instanceof MissionRejectedError) {
      return { status: 'rejected', reason: e.reason };
    }

    throw e;
  }
}

export async function abortMissionService(
  missionId: string,
  actor: Actor,
): Promise<AbortMissionServiceResult> {
  const missionRow = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
  });

  if (!missionRow) {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_NOT_FOUND',
        message: 'Mission not found',
      },
    };
  }

  const droneRows = await prisma.drone.findMany({ where: { missionId } });

  const next = abortMission(mapMission(missionRow), actor);
  if (next.status === 'rejected') {
    return next;
  }

  const updatedMission = await prisma.mission.update({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
    data: next.mission,
  });

  const rejected: RejectedDrone[] = [];

  for (const droneRow of droneRows) {
    const result = await sendCommandService(mapDrone(droneRow), 'hold');

    if (result.status === 'rejected') {
      rejected.push({ droneId: droneRow.id, reason: result.reason });
    }
  }

  return {
    status: 'success',
    mission: mapMission(updatedMission),
    rejected,
  };
}

export async function restoreMissionService(
  missionId: string,
  actor: Actor,
): Promise<RestoreMissionServiceResult> {
  const missionRow = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
  });
  if (!missionRow) {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_NOT_FOUND',
        message: 'Mission not found',
      },
    };
  }

  const next = restoreMission(mapMission(missionRow), actor);
  if (next.status === 'rejected') {
    return next;
  }

  const updatedMission = await prisma.mission.update({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
    data: next.mission,
  });

  return {
    status: 'success',
    mission: mapMission(updatedMission),
  };
}

export async function completeMissionService(
  missionId: string,
  actor: Actor,
): Promise<CompleteMissionServiceResult> {
  const missionRow = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
  });

  if (!missionRow) {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_NOT_FOUND',
        message: 'Mission not found',
      },
    };
  }

  const next = completeMission(mapMission(missionRow), actor);
  if (next.status === 'rejected') {
    return next;
  }

  const [updatedMission] = await prisma.$transaction([
    prisma.mission.update({
      where: { id: missionId },
      include: { waypoints: { orderBy: { order: 'asc' } } },
      data: next.mission,
    }),
    prisma.drone.updateMany({
      where: { missionId },
      data: { missionId: null },
    }),
  ]);

  return {
    status: 'success',
    mission: mapMission(updatedMission),
  };
}

export async function terminateMissionService(
  missionId: string,
  actor: Actor,
): Promise<TerminateMissionServiceResult> {
  const missionRow = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { waypoints: { orderBy: { order: 'asc' } } },
  });

  if (!missionRow) {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_NOT_FOUND',
        message: 'Mission not found',
      },
    };
  }

  const next = terminateMission(mapMission(missionRow), actor);
  if (next.status === 'rejected') {
    return next;
  }

  const [updatedMission] = await prisma.$transaction([
    prisma.mission.update({
      where: { id: missionId },
      include: { waypoints: { orderBy: { order: 'asc' } } },
      data: next.mission,
    }),
    prisma.drone.updateMany({
      where: { missionId },
      data: { missionId: null },
    }),
  ]);

  return {
    status: 'success',
    mission: mapMission(updatedMission),
  };
}

export async function createMissionService(
  name: string,
  actor: Actor,
): Promise<CreateMissionResult> {
  const next = buildNewMission(name, actor);

  const missionRow = await prisma.mission.create({
    include: { waypoints: { orderBy: { order: 'asc' } } },
    data: next,
  });

  return {
    status: 'success',
    mission: mapMission(missionRow),
  };
}
