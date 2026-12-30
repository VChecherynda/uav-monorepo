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
import { broadcastDronesService } from './broadcastDronesService.js';
import { broadcastDrones, hasClients } from '../lib/sockets.js';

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
      updatedAt: new Date(Date.now() - 10_000),
    },
  });
});

afterEach(async () => {
  await prisma.telemetry.deleteMany({ where: { droneId: 'drone-1' } });
  await prisma.drone.deleteMany({ where: { id: 'drone-1' } });
});

describe('broadcastDronesService', () => {
  it('broadcasts offline drone', async () => {
    vi.mocked(hasClients).mockReturnValue(true);

    await broadcastDronesService();

    expect(broadcastDrones).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'drone-1', link: 'OFFLINE' }),
      ]),
    );
  });

  it('skips broadcasting without stations', async () => {
    vi.mocked(hasClients).mockReturnValue(false);

    await broadcastDronesService();

    expect(broadcastDrones).not.toHaveBeenCalled();
  });
});

afterAll(() => prisma.$disconnect());
