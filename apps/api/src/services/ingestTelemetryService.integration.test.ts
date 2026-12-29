import {
  beforeEach,
  afterEach,
  afterAll,
  describe,
  it,
  expect,
  vi,
} from 'vitest';
import { prisma } from '../lib/prisma.js';
import { ingestTelemetryService } from './ingestTelemetryService.js';
import { broadcastEvent } from '../lib/sockets.js';

vi.mock('../lib/sockets.js');

beforeEach(async () => {
  await prisma.drone.create({
    data: {
      id: 'drone-1',
      name: 'Drone 1',
      lng: 0,
      lat: 0,
      altitude: 0,
      battery: 15,
    },
  });
});

afterEach(async () => {
  await prisma.telemetry.deleteMany({ where: { droneId: 'drone-1' } });
  await prisma.drone.deleteMany({ where: { id: 'drone-1' } });
});

describe('ingestTelemetryService', () => {
  it('stores telemetry and sends battery event', async () => {
    await ingestTelemetryService('drone-1', {
      type: 'drone:telemetry',
      lng: 133.93,
      lat: -23.71,
      altitude: 120,
      battery: 14,
    });

    const drone = await prisma.drone.findUniqueOrThrow({
      where: { id: 'drone-1' },
    });

    const telemetryCount = await prisma.telemetry.count({
      where: { droneId: 'drone-1' },
    });

    expect(drone).toMatchObject({
      lng: 133.93,
      lat: -23.71,
      altitude: 120,
      battery: 14,
    });

    expect(telemetryCount).toBe(1);
    expect(broadcastEvent).toHaveBeenCalledTimes(1);
  });

  it('sends 1 battery event for 2 critical messages', async () => {
    await ingestTelemetryService('drone-1', {
      type: 'drone:telemetry',
      lng: 133.93,
      lat: -23.71,
      altitude: 120,
      battery: 14,
    });
    await ingestTelemetryService('drone-1', {
      type: 'drone:telemetry',
      lng: 127.93,
      lat: -13.71,
      altitude: 100,
      battery: 13,
    });

    const telemetryCount = await prisma.telemetry.count({
      where: { droneId: 'drone-1' },
    });
    expect(telemetryCount).toBe(2);
    expect(broadcastEvent).toHaveBeenCalledTimes(1);
  });
});

afterAll(() => prisma.$disconnect());
