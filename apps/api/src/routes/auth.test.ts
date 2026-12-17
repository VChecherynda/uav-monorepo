import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp, type AppInstance } from '../app.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { config } from '../lib/config.js';
import { prisma } from '../lib/prisma.js';
import type { UnitMember, User } from '@prisma/client';
import { refreshTokensService } from '../services/refreshTokensService.js';
import { registerMemberService } from '../services/registerMemberService.js';
import { logoutUserService } from '../services/logoutUserService.js';
import type {
  RefreshTokenRejectReason,
  RegisterMemberRejectReason,
} from '@uav/shared';
import { hashToken } from '../lib/hashToken.js';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    unitMember: {
      findUnique: vi.fn(),
    },
    refreshToken: {
      create: vi.fn(),
    },
  },
}));

vi.mock('../services/refreshTokensService.js', () => ({
  refreshTokensService: vi.fn(),
}));

vi.mock('../services/registerMemberService.js', () => ({
  registerMemberService: vi.fn(),
}));

vi.mock('../services/logoutUserService.js', () => ({
  logoutUserService: vi.fn(),
}));

let app: AppInstance;

beforeEach(async () => {
  app = await buildApp();
});

afterEach(async () => {
  await app.close();
});

describe('auth me route', () => {
  it('returns 401 token invalid or expired', async () => {
    const token = null;

    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Invalid or expired token');
  });

  it('returns 401 when unitMember not found', async () => {
    const token = jwt.sign({ userId: 'user1' }, config.jwtSecret);

    vi.mocked(prisma.unitMember.findUnique).mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Unit member not found');
  });

  it('returns unitMember unitId and unitRole fields', async () => {
    const token = jwt.sign({ userId: 'user1' }, config.jwtSecret);

    vi.mocked(prisma.unitMember.findUnique).mockResolvedValueOnce({
      unitId: 'u1',
      unitRole: 'OPERATOR',
    } as UnitMember);

    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      unitId: 'u1',
      unitRole: 'OPERATOR',
    });
  });
});

describe('register route', () => {
  it('returns 201 when service succeeds', async () => {
    vi.mocked(registerMemberService).mockResolvedValueOnce({
      status: 'success',
      user: {
        id: 'U1',
        email: 'demo@uav.test',
      },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      body: {
        email: 'demo@uav.test',
        password: '12345678',
        code: 'code1234',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({
      status: 'success',
      user: {
        id: 'U1',
        email: 'demo@uav.test',
      },
    });
  });

  it("returns 404 when invitation doesn't exist", async () => {
    vi.mocked(registerMemberService).mockResolvedValueOnce({
      status: 'rejected',
      reason: {
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation not found',
      },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      body: {
        email: 'new-operator@uav.test.com',
        password: 'new-operator',
        code: 'testCode',
      },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({
      status: 'rejected',
      reason: {
        code: 'INVITATION_NOT_FOUND',
        message: 'Invitation not found',
      },
    });
  });

  it.each([
    [
      {
        code: 'INVITATION_IS_EXPIRED',
        message: 'Invitation is expired',
      } as RegisterMemberRejectReason,
    ],
    [
      {
        code: 'INVITATION_ALREADY_USED',
        message: 'Invitation has already been used',
      } as RegisterMemberRejectReason,
    ],
    [
      {
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Email already registered',
      } as RegisterMemberRejectReason,
    ],
  ])('returns 409 with reason $code', async (reason) => {
    vi.mocked(registerMemberService).mockResolvedValueOnce({
      status: 'rejected',
      reason,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      body: {
        email: 'new-operator@uav.test.com',
        password: 'new-operator',
        code: 'testCode',
      },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      status: 'rejected',
      reason,
    });
  });

  it('returns 400 for invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      body: {},
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('Validation failed');
    expect(registerMemberService).not.toHaveBeenCalled();
  });
});

describe('login route', () => {
  const passwordHash = bcrypt.hashSync('password123', 10);

  it('returns 200 with user and token pair', async () => {
    const user = {
      id: 'user1',
      email: 'demo@uav.test',
    };

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      ...user,
      passwordHash,
    } as User);

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      body: {
        email: 'demo@uav.test',
        password: 'password123',
      },
    });

    const parsedResponse = res.json();

    expect(res.statusCode).toBe(200);
    expect(parsedResponse).toEqual({
      user,
      refreshToken: expect.any(String),
      accessToken: expect.any(String),
    });
    expect(prisma.refreshToken.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        expiresAt: expect.any(Date),
        tokenHash: hashToken(parsedResponse.refreshToken),
      },
    });
  });

  it('returns access token with lifetime of 300 seconds', async () => {
    const user = {
      id: 'user1',
      email: 'demo@uav.test',
    };

    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      ...user,
      passwordHash,
    } as User);

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      body: {
        email: 'demo@uav.test',
        password: 'password123',
      },
    });

    const parsedResponse = res.json();
    const payload = jwt.verify(
      parsedResponse.accessToken,
      config.jwtSecret,
    ) as {
      exp: number;
      iat: number;
    };

    expect(payload.exp - payload.iat).toBe(300);
  });

  it('returns 400 for invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      body: {},
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('Validation failed');
  });

  it.each([
    ['unknown email', null],
    [
      'wrong password',
      {
        id: 'user1',
        email: 'demo@uav.test',
        passwordHash,
      } as User,
    ],
  ])('returns 401 for $0', async (label, user) => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(user);

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      body: {
        email: 'demo@uav.test',
        password: 'fakePassword',
      },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Invalid credentials');
  });
});

describe('refresh route', () => {
  it('returns 200 with token pair', async () => {
    vi.mocked(refreshTokensService).mockResolvedValueOnce({
      status: 'success',
      accessToken: 'accessToken',
      refreshToken: 'refreshToken',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      body: {
        refreshToken: 'oldRefreshToken',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      accessToken: 'accessToken',
      refreshToken: 'refreshToken',
    });
  });

  it('returns 400 for invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      body: {},
    });

    expect(res.statusCode).toBe(400);
    expect(refreshTokensService).not.toHaveBeenCalled();
    expect(res.json().error).toBe('Validation failed');
  });

  it.each([
    ['REFRESH_TOKEN_NOT_FOUND' as RefreshTokenRejectReason['code']],
    ['REFRESH_TOKEN_IS_EXPIRED' as RefreshTokenRejectReason['code']],
    ['REFRESH_TOKEN_ALREADY_USED' as RefreshTokenRejectReason['code']],
  ])('returns 401 for $0', async (code) => {
    vi.mocked(refreshTokensService).mockResolvedValueOnce({
      status: 'rejected',
      code,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      body: {
        refreshToken: 'oldRefreshToken',
      },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe('Invalid or expired refresh token');
  });
});

describe('logout route', () => {
  it('returns 204 when service succeeds', async () => {
    vi.mocked(logoutUserService).mockResolvedValueOnce({
      status: 'success',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      body: {
        refreshToken: 'refreshToken',
      },
    });

    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
  });

  it('returns 204 when service rejects', async () => {
    vi.mocked(logoutUserService).mockResolvedValueOnce({
      status: 'rejected',
      code: 'REFRESH_TOKEN_NOT_FOUND',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      body: {
        refreshToken: 'refreshToken',
      },
    });

    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
  });

  it('returns 400 for invalid body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      body: {},
    });

    expect(res.statusCode).toBe(400);
    expect(logoutUserService).not.toHaveBeenCalled();
    expect(res.json().error).toBe('Validation failed');
  });
});
