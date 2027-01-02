import type { Coordinate, DroneTelemetryMessage } from '@uav/shared';

const BATTERY_RECOVERY_THRESHOLD = 5;
const INITIAL_BATTERY = 100;
const HOME_STEP_RATIO = 0.01;

export function nextTelemetry(
  telemetry: DroneTelemetryMessage,
  home: Coordinate,
): DroneTelemetryMessage {
  const shouldRecover = telemetry.battery < BATTERY_RECOVERY_THRESHOLD;

  if (shouldRecover) {
    return {
      ...telemetry,
      battery: INITIAL_BATTERY,
      altitude: 0,
      lng: home.lng,
      lat: home.lat,
    };
  }

  return {
    ...telemetry,
    battery: telemetry.battery - (Math.random() < 0.01 ? 1 : 0),
    lng:
      telemetry.lng +
      (Math.random() - 0.5) * 0.003 +
      (home.lng - telemetry.lng) * HOME_STEP_RATIO,
    lat:
      telemetry.lat +
      (Math.random() - 0.5) * 0.003 +
      (home.lat - telemetry.lat) * HOME_STEP_RATIO,
  };
}
