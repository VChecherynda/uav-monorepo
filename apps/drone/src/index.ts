import { connectToServer } from './lib/socket.js';
import { reportTelemetryService } from './services/reportTelemetryService.js';

connectToServer();

const TELEMETRY_INTERVAL_MS = 2000;

setInterval(reportTelemetryService, TELEMETRY_INTERVAL_MS);
