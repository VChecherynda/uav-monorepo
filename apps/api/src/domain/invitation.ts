import type { Invitation } from '@prisma/client';
import type { InvitationConflictReason } from '@uav/shared';

export const canUseInvitation = (
  invitation: Pick<Invitation, 'expiresAt' | 'usedAt'>,
  now: Date,
):
  | {
      status: 'success';
    }
  | {
      status: 'rejected';
      reason: InvitationConflictReason;
    } => {
  const { expiresAt, usedAt } = invitation;

  if (expiresAt < now) {
    return {
      status: 'rejected',
      reason: {
        code: 'INVITATION_IS_EXPIRED',
        message: 'Invitation is expired',
      },
    };
  }

  if (usedAt !== null) {
    return {
      status: 'rejected',
      reason: {
        code: 'INVITATION_ALREADY_USED',
        message: 'Invitation has already been used',
      },
    };
  }

  return {
    status: 'success',
  };
};
