import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { canUseInvitation } from '../domain/invitation.js';
import type { InvitationRejectReason, User } from '@uav/shared';
import { Prisma } from '@prisma/client';

export type RegisterMemberRejectReason =
  | {
      code: 'EMAIL_ALREADY_REGISTERED';
      message: string;
    }
  | InvitationRejectReason;

type RegisterMemberResult =
  | { status: 'success'; user: User }
  | {
      status: 'rejected';
      reason: RegisterMemberRejectReason;
    };

async function lockInvitationRow(
  tx: Prisma.TransactionClient,
  code: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Invitation" WHERE "code"=${code} FOR UPDATE`;
}

export async function registerMemberService(
  email: string,
  password: string,
  code: string,
  now: Date,
): Promise<RegisterMemberResult> {
  const invitation = await prisma.invitation.findUnique({
    where: { code },
  });

  if (!invitation) {
    return {
      status: 'rejected',
      reason: {
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation not found',
      },
    };
  }

  const next = canUseInvitation(invitation, now);
  if (next.status === 'rejected') {
    return next;
  }

  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    return {
      status: 'rejected',
      reason: {
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Email already registered',
      },
    };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<RegisterMemberResult> => {
        await lockInvitationRow(tx, code);

        const lockedInvitation = await tx.invitation.findUnique({
          where: { code },
        });

        if (!lockedInvitation) {
          return {
            status: 'rejected',
            reason: {
              code: 'INVITATION_NOT_FOUND',
              message: 'Invitation not found',
            },
          };
        }

        const recheckedNext = canUseInvitation(lockedInvitation, now);
        if (recheckedNext.status === 'rejected') {
          return recheckedNext;
        }

        const user = await tx.user.create({
          data: { email, passwordHash },
          select: { id: true, email: true },
        });

        const { unitId, unitRole } = lockedInvitation;

        await tx.unitMember.create({
          data: {
            unitId,
            unitRole,
            userId: user.id,
          },
        });

        await tx.invitation.update({
          where: {
            code,
          },
          data: {
            usedAt: now,
          },
        });

        return { status: 'success', user };
      },
    );

    return result;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      // P2002 -specific prisma error «Unique constraint failed»
      if (error.code === 'P2002') {
        return {
          status: 'rejected',
          reason: {
            code: 'EMAIL_ALREADY_REGISTERED',
            message: 'Email already registered',
          },
        };
      }
    }

    throw error;
  }
}
