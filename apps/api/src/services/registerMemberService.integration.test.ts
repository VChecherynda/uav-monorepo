import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerMemberService } from './registerMemberService.js';
import { prisma } from '../lib/prisma.js';
import type { UnitMember, User } from '@prisma/client';

let user: User;
let unitMember: UnitMember;

const INVITATION_CODE = '12345678';
const INVITATION_CODE_2 = '87654321';
const NEW_USER_EMAIL = 'new-operator@uav.test.com';
const NEW_USER_EMAIL_2 = 'new-operator-2@uav.test.com';

const presentMS = Date.now();
const dayMS = 24 * 60 * 60 * 1000;
const present = new Date(presentMS);
const future = new Date(presentMS + dayMS);

beforeEach(async () => {
  user = await prisma.user.findUniqueOrThrow({
    where: { email: 'demo@uav.test' },
  });

  unitMember = await prisma.unitMember.findUniqueOrThrow({
    where: { userId: user.id },
  });

  await prisma.invitation.create({
    data: {
      code: INVITATION_CODE,
      unitRole: 'OPERATOR',
      expiresAt: future,
      createdBy: user.id,
      unitId: unitMember.unitId,
    },
  });
});

describe('registerMemberService', () => {
  it('joins user to unit and returns user', async () => {
    const result = await registerMemberService(
      NEW_USER_EMAIL,
      'new-password',
      INVITATION_CODE,
      present,
    );

    const newUser = await prisma.user.findUniqueOrThrow({
      where: { email: NEW_USER_EMAIL },
    });

    const newUnitMember = await prisma.unitMember.findUniqueOrThrow({
      where: {
        userId: newUser.id,
      },
    });

    const invitation = await prisma.invitation.findUniqueOrThrow({
      where: {
        code: INVITATION_CODE,
      },
    });

    expect(result).toEqual({
      status: 'success',
      user: {
        id: newUser.id,
        email: newUser.email,
      },
    });
    expect(newUnitMember.unitRole).toBe('OPERATOR');
    expect(newUnitMember.unitId).toBe(unitMember.unitId);
    expect(invitation.usedAt).toEqual(present);
  });

  it('rejects unknown invitation', async () => {
    const result = await registerMemberService(
      NEW_USER_EMAIL,
      'new-password',
      'non-existing-code',
      present,
    );

    expect(result).toEqual({
      status: 'rejected',
      reason: {
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation not found',
      },
    });
  });

  it('rejects registered email', async () => {
    const result = await registerMemberService(
      'demo@uav.test',
      'password123',
      INVITATION_CODE,
      present,
    );

    const invitation = await prisma.invitation.findUniqueOrThrow({
      where: {
        code: INVITATION_CODE,
      },
    });

    expect(result).toEqual({
      status: 'rejected',
      reason: {
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Email already registered',
      },
    });
    expect(invitation.usedAt).toEqual(null);
  });

  it('rejects used invitation', async () => {
    await registerMemberService(
      NEW_USER_EMAIL,
      'new-password',
      INVITATION_CODE,
      present,
    );

    const repeat = await registerMemberService(
      NEW_USER_EMAIL_2,
      'new-password',
      INVITATION_CODE,
      present,
    );

    expect(repeat).toEqual({
      status: 'rejected',
      reason: {
        code: 'INVITATION_ALREADY_USED',
        message: 'Invitation has already been used',
      },
    });
  });

  it('allows 1 success of 2 concurrent registrations with same invitation', async () => {
    // Warm-up: 2 concurrent queries make Prisma open 2 connections.
    // Otherwise the second connection is opened with a delay, the second transaction
    // starts after the first one, and the test passes even without the lock.

    await Promise.all([prisma.$queryRaw`SELECT 1`, prisma.$queryRaw`SELECT 1`]);

    const results = await Promise.all([
      registerMemberService(
        NEW_USER_EMAIL,
        'new-password-1',
        INVITATION_CODE,
        present,
      ),
      registerMemberService(
        NEW_USER_EMAIL_2,
        'new-password-2',
        INVITATION_CODE,
        present,
      ),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'rejected',
      'success',
    ]);

    const count = await prisma.user.count({
      where: { email: { in: [NEW_USER_EMAIL, NEW_USER_EMAIL_2] } },
    });

    expect(count).toBe(1);
  });

  it('allows 1 success of 2 concurrent registrations with same email', async () => {
    await prisma.invitation.create({
      data: {
        code: INVITATION_CODE_2,
        unitRole: 'OPERATOR',
        expiresAt: future,
        createdBy: user.id,
        unitId: unitMember.unitId,
      },
    });

    const results = await Promise.all([
      registerMemberService(
        NEW_USER_EMAIL,
        'new-password-1',
        INVITATION_CODE,
        present,
      ),
      registerMemberService(
        NEW_USER_EMAIL,
        'new-password-2',
        INVITATION_CODE_2,
        present,
      ),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'rejected',
      'success',
    ]);

    const rejectResult = results.find((r) => r.status === 'rejected');
    expect(rejectResult?.reason.code).toBe('EMAIL_ALREADY_REGISTERED');

    const count = await prisma.invitation.count({
      where: {
        code: { in: [INVITATION_CODE, INVITATION_CODE_2] },
        usedAt: { not: null },
      },
    });

    expect(count).toBe(1);
  });
});

afterEach(async () => {
  await prisma.invitation.deleteMany({ where: { code: INVITATION_CODE } });
  await prisma.invitation.deleteMany({ where: { code: INVITATION_CODE_2 } });
  await prisma.user.deleteMany({
    where: { email: NEW_USER_EMAIL },
  });
  await prisma.user.deleteMany({
    where: { email: NEW_USER_EMAIL_2 },
  });
});

afterAll(() => prisma.$disconnect());
