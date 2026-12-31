import { WebSocket } from 'ws';
import { config } from './config.js';
import type { DroneTelemetryMessage } from '@uav/shared';

let socket: WebSocket | null = null;
let retryCount = 0;

const MAX_RETRY_DELAY_MS = 16000;

export function connectToServer() {
  socket = new WebSocket(config.wsUrl, {
    headers: { Authorization: `Bearer ${config.droneKey}` },
  });

  socket.on('open', () => {
    retryCount = 0;
    console.log('Drone connected to server');
  });

  socket.on('close', () => {
    const delay = Math.min(1000 * 2 ** retryCount, MAX_RETRY_DELAY_MS);
    retryCount++;
    setTimeout(connectToServer, delay);
    console.log(`Drone disconnected from server, retry in ${delay} ms`);
  });

  socket.on('error', (err: NodeJS.ErrnoException) => {
    console.error('Drone connection to server error', err.code ?? err.message);
  });
}

export function hasConnection() {
  return socket?.readyState === 1;
}

export function sendToServer(telemetry: DroneTelemetryMessage) {
  socket?.send(JSON.stringify(telemetry));
}
