import type { DroneTelemetryMessage } from '@uav/shared';
import { prisma } from '../lib/prisma.js';
import { hasBatteryBecomeCritical } from '../domain/drone.js';
import { broadcastEvent } from '../lib/sockets.js';

export async function ingestTelemetryService(
  droneId: string,
  message: DroneTelemetryMessage,
): Promise<void> {
  const drone = await prisma.drone.findUniqueOrThrow({
    where: { id: droneId },
  });

  const batteryCritical = hasBatteryBecomeCritical(drone, message.battery);

  await prisma.$transaction(async (tx) => {
    await tx.drone.update({
      where: {
        id: droneId,
      },
      data: {
        lat: message.lat,
        lng: message.lng,
        altitude: message.altitude,
        battery: message.battery,
      },
    });
    await tx.telemetry.create({
      data: {
        droneId,
        lat: message.lat,
        lng: message.lng,
        altitude: message.altitude,
        battery: message.battery,
      },
    });
  });

  if (batteryCritical) {
    broadcastEvent(
      {
        type: 'BatteryCritical',
        droneId,
        battery: message.battery,
        at: new Date().toISOString(),
      },
      drone,
    );
  }
}
