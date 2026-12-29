import type {
  Drone,
  DroneAction,
  DroneCommandConflictReason,
} from '@uav/shared';
import { resolveRejection, nextPhaseAndMode } from '@uav/shared';

const BATTERY_CRITICAL_THRESHOLD = 15; // battery 15%

export const executeCommand = (
  drone: Drone,
  action: DroneAction,
):
  | { status: 'success'; drone: Partial<Drone> }
  | { status: 'rejected'; reason: DroneCommandConflictReason } => {
  const reason = resolveRejection(drone, action);

  if (reason) {
    return {
      status: 'rejected',
      reason,
    };
  }

  if (drone.battery < 20) {
    return {
      status: 'rejected',
      reason: {
        code: 'INSUFFICIENT_BATTERY',
        message: `Insufficient battery: ${drone.battery}%`,
      },
    };
  }

  const { flightPhase, flightMode } = nextPhaseAndMode(drone, action);

  return {
    status: 'success',
    drone: {
      flightPhase,
      flightMode,
    },
  };
};

export const hasBatteryBecomeCritical = (
  drone: Pick<Drone, 'battery'>,
  newBattery: number,
) => {
  return (
    drone.battery >= BATTERY_CRITICAL_THRESHOLD &&
    newBattery < BATTERY_CRITICAL_THRESHOLD
  );
};
