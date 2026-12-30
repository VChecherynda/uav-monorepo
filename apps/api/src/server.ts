import { startSimulation } from './lib/simulation.js';
import { startHousekeeping } from './lib/housekeeping.js';
import { hasClients, startHeartbeat } from './lib/sockets.js';
import { prisma } from './lib/prisma.js';
import { config } from './lib/config.js';
import { buildApp } from './app.js';
import { broadcastDronesService } from './services/broadcastDronesService.js';

const BROADCAST_INTERVAL_MS = 2000;

const app = await buildApp();
const address = await app.listen({ port: config.port, host: config.host });
app.log.info(`API on ${address}`);

const simulationTimer = startSimulation(hasClients);

const broadcastTimer = setInterval(() => {
  broadcastDronesService().catch((err) => {
    app.log.error({ err }, 'Broadcast tick failed');
  });
}, BROADCAST_INTERVAL_MS);

const housekeepingTimer = startHousekeeping();
const heartbeatTimer = startHeartbeat();

app.log.info(
  'Background processes started: simulation, broadcast, housekeeping, heartbeat',
);

const shutdown = async (signal: string) => {
  app.log.info(`Received ${signal}, starting graceful shutdown...`);

  clearInterval(simulationTimer);
  clearInterval(broadcastTimer);
  clearInterval(housekeepingTimer);
  clearInterval(heartbeatTimer);
  app.log.info('Background timers stopped');

  await app.close();
  app.log.info('HTTP server closed');

  await prisma.$disconnect();
  app.log.info('Database disconnected');

  process.exit(0);
};

process.on('SIGTERM', () => {
  process.stdout.write('>>> SIGTERM RECEIVED <<<\n');
  shutdown('SIGTERM');
});
process.on('SIGINT', () => shutdown('SIGINT'));
