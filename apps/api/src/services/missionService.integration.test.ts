import { beforeEach, afterEach, afterAll, describe, it, expect } from 'vitest';
import { prisma } from '../lib/prisma.js';
import { createMissionService, startMissionService } from './missionService.js';
import type { Actor } from '../domain/actor.js';
import type { Drone } from '@prisma/client';

let actor: Actor;
let drone: Drone;

beforeEach(async () => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: 'demo@uav.test' },
  });

  const unitMember = await prisma.unitMember.findUniqueOrThrow({
    where: { userId: user.id },
  });

  actor = {
    userId: user.id,
    unitId: unitMember.unitId,
    unitRole: unitMember.unitRole,
  };

  const mission = await prisma.mission.create({
    data: {
      id: 'race-m',
      status: 'draft',
      name: 'Race mission 1',
      unitId: unitMember.unitId,
      authorId: unitMember.userId,
    },
  });

  await prisma.waypoint.create({
    data: {
      lng: 8,
      lat: 12,
      missionId: mission.id,
      order: 0,
    },
  });

  drone = await prisma.drone.findFirstOrThrow({
    where: { name: 'Owl-3' },
  });

  await prisma.drone.update({
    where: { id: drone.id },
    data: {
      missionId: mission.id,
    },
  });
});

afterEach(async () => {
  await prisma.waypoint.deleteMany({ where: { missionId: 'race-m' } });
  await prisma.drone.update({
    where: { id: drone.id },
    data: {
      missionId: null,
    },
  });
  await prisma.mission.delete({ where: { id: 'race-m' } });
});

it('allows 1 success of 2 concurrent starts', async () => {
  const results = await Promise.all([
    startMissionService('race-m', actor),
    startMissionService('race-m', actor),
  ]);

  expect(results.map((r) => r.status).sort()).toEqual(['rejected', 'success']);

  const mission = await prisma.mission.findUniqueOrThrow({
    where: { id: 'race-m' },
  });

  expect(mission.status).toBe('in-progress');
});

it('drone returning home accepts mission on start', async () => {
  await prisma.drone.update({
    where: { id: drone.id },
    data: {
      flightPhase: 'IN_AIR',
      flightMode: 'RTL',
    },
  });

  await startMissionService('race-m', actor);

  const droneRow = await prisma.drone.findUniqueOrThrow({
    where: { id: drone.id },
  });

  expect(droneRow.flightMode).toBe('AUTO');
  expect(droneRow.flightPhase).toBe('IN_AIR');
});

describe('createMissionService', () => {
  it("saves mission in actor's unit and returns it", async () => {
    const result = await createMissionService('Recon sector 3', actor);

    const row = await prisma.mission.findFirstOrThrow({
      where: { name: 'Recon sector 3' },
    });

    expect(result).toEqual({
      status: 'success',
      mission: {
        id: row.id,
        name: 'Recon sector 3',
        waypoints: [],
        status: 'draft',
        unitId: actor.unitId,
        authorId: actor.userId,
        reason: null,
      },
    });
    expect(row.unitId).toBe(actor.unitId);
    expect(row.authorId).toBe(actor.userId);
  });

  afterEach(async () => {
    await prisma.mission.deleteMany({ where: { name: 'Recon sector 3' } });
  });
});

afterAll(() => prisma.$disconnect());
