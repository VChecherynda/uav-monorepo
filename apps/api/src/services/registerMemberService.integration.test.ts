import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerMemberService } from './registerMemberService.js';
import { prisma } from '../lib/prisma.js';
import type { UnitMember, User } from '@prisma/client';

let user: User;
let unitMember: UnitMember;

const INVITATION_CODE = '12345678';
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
});

afterEach(async () => {
  await prisma.invitation.deleteMany({ where: { code: INVITATION_CODE } });
  await prisma.user.deleteMany({
    where: { email: NEW_USER_EMAIL },
  });
  await prisma.user.deleteMany({
    where: { email: NEW_USER_EMAIL_2 },
  });
});

afterAll(() => prisma.$disconnect());
