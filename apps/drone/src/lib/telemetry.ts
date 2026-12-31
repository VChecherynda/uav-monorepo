import type { DroneTelemetryMessage } from '@uav/shared';
import { config } from './config.js';

let telemetry: DroneTelemetryMessage = {
  type: 'drone:telemetry',
  ...config.home,
  altitude: 0,
  battery: 100,
};

export function readTelemetry() {
  return telemetry;
}

export function writeTelemetry(newTelemetry: DroneTelemetryMessage) {
  telemetry = newTelemetry;
}
