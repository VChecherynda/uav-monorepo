import {
  type Mission,
  type Geofence,
  type Drone,
  type MissionConflictReason,
  type MissionNotFoundReason,
  collectZoneViolations,
  resolveStartRejection,
} from '@uav/shared';
import type { Actor } from './actor.js';

export const assignDrone = (
  mission: Pick<Mission, 'status' | 'unitId'>,
  drone: Drone,
  actor: Actor,
):
  | {
      status: 'success';
    }
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'draft') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_IS_NOT_DRAFT',
        message: 'Only draft missions can be assigned',
      },
    };
  }

  if (drone.missionId !== null) {
    return {
      status: 'rejected',
      reason: {
        code: 'DRONE_IS_NOT_READY',
        message: 'Drone is on another mission',
      },
    };
  }

  if (drone.disposition === 'EXPENDED') {
    return {
      status: 'rejected',
      reason: {
        code: 'DRONE_IS_NOT_READY',
        message: 'Drone is expended',
      },
    };
  }

  return {
    status: 'success',
  };
};

export const unassignDrone = (
  mission: Pick<Mission, 'status' | 'unitId' | 'id'>,
  drone: Drone,
  actor: Actor,
):
  | {
      status: 'success';
    }
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (drone.disposition === 'EXPENDED') {
    return {
      status: 'rejected',
      reason: {
        code: 'DRONE_IS_NOT_READY',
        message: 'Drone is expended',
      },
    };
  }

  if (mission.status !== 'draft') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_IS_NOT_DRAFT',
        message: 'Only draft missions can be unassigned',
      },
    };
  }

  if (drone.missionId !== mission.id) {
    return {
      status: 'rejected',
      reason: {
        code: 'DRONE_IS_NOT_ON_MISSION',
        message: 'Drone is not on this mission',
      },
    };
  }

  return {
    status: 'success',
  };
};

export type StartMissionPatch = {
  status: 'success';
  mission: Pick<Mission, 'status'>;
};

export type AbortMissionPatch = {
  status: 'success';
  mission: Pick<Mission, 'status'>;
};

export type RestoreMissionPatch = {
  status: 'success';
  mission: Pick<Mission, 'status'>;
};

export type TerminateMissionPatch = {
  status: 'success';
  mission: Pick<Mission, 'status'>;
};

export type CompleteMissionPatch = {
  status: 'success';
  mission: Pick<Mission, 'status'>;
};

export const canReplaceWaypoints = (
  mission: Mission,
  actor: Actor,
):
  | { status: 'success' }
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'draft') {
    return {
      status: 'rejected',
      reason: {
        code: 'WAYPOINTS_CANNOT_BE_REPLACED',
        message: 'Waypoints can only be replaced while mission is draft',
      },
    };
  }

  return {
    status: 'success',
  };
};

export const startMission = (
  mission: Mission,
  drones: Drone[],
  zones: Geofence[],
  actor: Actor,
):
  | StartMissionPatch
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const unitRejection = resolveUnitRejection(mission, actor);

  if (unitRejection) {
    return { status: 'rejected', reason: unitRejection };
  }

  const startRejection = resolveStartRejection(mission, drones, zones);

  if (startRejection) {
    return { status: 'rejected', reason: startRejection };
  }

  return {
    status: 'success',
    mission: { status: 'in-progress' },
  };
};

export const abortMission = (
  mission: Mission,
  actor: Actor,
):
  | AbortMissionPatch
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'in-progress') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_CANNOT_BE_ABORTED',
        message: `Cannot abort mission in status "${mission.status}"`,
      },
    };
  }

  return {
    status: 'success',
    mission: { status: 'aborted' },
  };
};

export const completeMission = (
  mission: Mission,
  actor: Actor,
):
  | CompleteMissionPatch
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'in-progress') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_IS_NOT_IN_PROGRESS',
        message: 'Only in-progress missions can be completed',
      },
    };
  }

  return {
    status: 'success',
    mission: { status: 'completed' },
  };
};

export const restoreMission = (
  mission: Mission,
  actor: Actor,
):
  | RestoreMissionPatch
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'aborted') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_CANNOT_BE_RESTORED',
        message: 'Only aborted missions can be restored',
      },
    };
  }

  return {
    status: 'success',
    mission: {
      status: 'draft',
    },
  };
};

export const terminateMission = (
  mission: Mission,
  actor: Actor,
):
  | TerminateMissionPatch
  | {
      status: 'rejected';
      reason: MissionConflictReason | MissionNotFoundReason;
    } => {
  const rejection = resolveUnitRejection(mission, actor);
  if (rejection) {
    return { status: 'rejected', reason: rejection };
  }

  if (mission.status !== 'aborted') {
    return {
      status: 'rejected',
      reason: {
        code: 'MISSION_CANNOT_BE_TERMINATED',
        message: 'Only aborted missions can be terminated',
      },
    };
  }

  return {
    status: 'success',
    mission: {
      status: 'terminated',
    },
  };
};

export const resolveUnitRejection = (
  mission: Pick<Mission, 'unitId'>,
  actor: Actor,
): MissionNotFoundReason | undefined => {
  if (mission.unitId !== actor.unitId) {
    return {
      code: 'MISSION_NOT_FOUND',
      message: 'Mission not found',
    };
  }

  return undefined;
};

export const buildNewMission = (
  name: string,
  actor: Actor,
): Pick<Mission, 'name' | 'status' | 'unitId' | 'authorId'> => {
  return {
    name,
    status: 'draft',
    unitId: actor.unitId,
    authorId: actor.userId,
  };
};
