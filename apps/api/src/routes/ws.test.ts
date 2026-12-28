import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, type AppInstance } from '../app.js';

vi.mock('../lib/prisma.js', () => ({
  prisma: { drone: { findUnique: vi.fn().mockResolvedValue(null) } },
}));

let app: AppInstance;

beforeEach(async () => {
  app = await buildApp();
});

afterEach(async () => {
  await app.close();
});

describe('drone link route', () => {
  it('returns 401 without key', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/ws/drone-link',
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Missing or invalid key');
  });

  it('returns 401 for unknown key', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/ws/drone-link',
      headers: { authorization: 'Bearer stranger-key' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Drone not found');
  });
});
