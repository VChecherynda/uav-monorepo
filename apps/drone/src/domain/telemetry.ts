import type { Coordinate, DroneTelemetryMessage } from '@uav/shared';

const BATTERY_RECOVERY_THRESHOLD = 5;
const INITIAL_BATTERY = 100;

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
    lng: telemetry.lng + (Math.random() - 0.5) * 0.003,
    lat: telemetry.lat + (Math.random() - 0.5) * 0.003,
  };
}
