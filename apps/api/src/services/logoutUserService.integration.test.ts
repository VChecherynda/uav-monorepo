import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { logoutUserService } from './logoutUserService.js';
import { hashToken } from '../lib/hashToken.js';
import { prisma } from '../lib/prisma.js';
import type { User } from '@prisma/client';

let user: User;

const presentMS = Date.now();
const dayMS = 24 * 60 * 60 * 1000;
const future = new Date(presentMS + dayMS);

beforeEach(async () => {
  user = await prisma.user.findUniqueOrThrow({
    where: { email: 'demo@uav.test' },
  });

  const tokenHash = hashToken('refreshTokenOne');

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: future,
      usedAt: null,
    },
  });
});

describe('logoutUserService', () => {
  it('deletes only given refresh token', async () => {
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken('refreshTokenTwo'),
        expiresAt: future,
        usedAt: null,
      },
    });

    const result = await logoutUserService('refreshTokenTwo');
    const deletedTokens = await prisma.refreshToken.findMany({
      where: { tokenHash: hashToken('refreshTokenTwo') },
    });
    const remainingTokens = await prisma.refreshToken.findMany({
      where: { tokenHash: hashToken('refreshTokenOne') },
    });

    expect(result.status).toBe('success');
    expect(deletedTokens.length).toBe(0);
    expect(remainingTokens.length).toBe(1);
  });

  it('rejects deleted refresh token', async () => {
    await logoutUserService('refreshTokenOne');
    const result = await logoutUserService('refreshTokenOne');

    expect(result).toEqual({
      status: 'rejected',
      code: 'REFRESH_TOKEN_NOT_FOUND',
    });
  });
});

afterEach(async () => {
  await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
});

afterAll(() => prisma.$disconnect());
