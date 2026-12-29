import type { WebSocket } from 'ws';
import type { WSMessage, Drone, DomainEvent } from '@uav/shared';
import { logger } from '../lib/logger.js';
const log = logger.child({ module: 'sockets' });

const HEARTBEAT_INTERVAL_MS = 10_000;
const WS_CLOSE_CODE_ACCESS_TOKEN_EXPIRED = 4401;

type ClientState = {
  unitId: string;
  isAlive: boolean;
  accessTokenExpiresAt: Date;
};

const clientUnits = new Map<WebSocket, ClientState>();

export const hasClients = () => {
  return clientUnits.size > 0;
};

export const startHeartbeat = () => {
  return setInterval(() => {
    const now = new Date();

    for (const [client, state] of clientUnits) {
      if (state.isAlive === false) {
        client.terminate();
      } else if (state.accessTokenExpiresAt < now) {
        client.close(
          WS_CLOSE_CODE_ACCESS_TOKEN_EXPIRED,
          'Access token is expired',
        );
      } else {
        state.isAlive = false;
        client.ping();
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
};

export function trackClient(
  socket: WebSocket,
  {
    unitId,
    accessTokenExpiresAt,
  }: Pick<ClientState, 'unitId' | 'accessTokenExpiresAt'>,
) {
  clientUnits.set(socket, {
    unitId,
    isAlive: true,
    accessTokenExpiresAt,
  });

  socket.on('close', () => {
    log.info('WS client disconnected');
    clientUnits.delete(socket);
  });

  socket.on('error', (err: Error) => {
    log.error({ err }, 'WS error');
    clientUnits.delete(socket);
  });

  socket.on('pong', () => {
    const state = clientUnits.get(socket);
    if (state) {
      state.isAlive = true;
    }
  });
}

export function broadcastDrones(drones: Drone[]) {
  if (clientUnits.size === 0) return;

  for (const [client, state] of clientUnits) {
    const unitDrones = drones.filter((d) => d.unitId === state.unitId);

    const payload: WSMessage = {
      type: 'drones:snapshot',
      data: unitDrones,
    };
    const serialized = JSON.stringify(payload);

    if (client.readyState === 1) {
      client.send(serialized);
    }
  }
}

export function broadcastEvent(
  event: DomainEvent,
  drone: Pick<Drone, 'unitId'>,
) {
  if (drone.unitId === null || clientUnits.size === 0) return;

  const payload: WSMessage = event;
  const serialized = JSON.stringify(payload);

  for (const [client, state] of clientUnits) {
    if (state.unitId !== drone.unitId) continue;
    if (client.readyState === 1) {
      client.send(serialized);
    }
  }
}
