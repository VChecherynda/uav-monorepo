import { prisma } from '../lib/prisma.js';
import { broadcastDrones, hasClients } from '../lib/sockets.js';
import { mapDrones } from '../lib/mappers.js';

export async function broadcastDronesService(): Promise<void> {
  if (!hasClients()) {
    return;
  }

  const droneRows = await prisma.drone.findMany({ orderBy: { name: 'asc' } });
  broadcastDrones(mapDrones(droneRows));
}
