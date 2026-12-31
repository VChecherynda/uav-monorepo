import { nextTelemetry } from '../domain/telemetry.js';
import { config } from '../lib/config.js';
import { hasConnection, sendToServer } from '../lib/socket.js';
import { readTelemetry, writeTelemetry } from '../lib/telemetry.js';

export function reportTelemetryService() {
  const telemetry = readTelemetry();

  const next = nextTelemetry(telemetry, config.home);
  writeTelemetry(next);

  if (!hasConnection()) {
    return;
  }

  sendToServer(next);
}
