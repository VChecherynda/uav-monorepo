import { hashToken } from '../lib/hashToken.js';
import { prisma } from '../lib/prisma.js';

type LogoutUserRejectReason = 'REFRESH_TOKEN_NOT_FOUND';

type LogoutUserResult =
  | {
      status: 'rejected';
      code: LogoutUserRejectReason;
    }
  | {
      status: 'success';
    };

export async function logoutUserService(
  refreshToken: string,
): Promise<LogoutUserResult> {
  const refreshTokenHash = hashToken(refreshToken);
  const result = await prisma.refreshToken.deleteMany({
    where: { tokenHash: refreshTokenHash },
  });

  if (result.count === 0) {
    return {
      status: 'rejected',
      code: 'REFRESH_TOKEN_NOT_FOUND',
    };
  }

  return {
    status: 'success',
  };
}
