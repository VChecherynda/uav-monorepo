import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import rateLimit from '@fastify/rate-limit';
import { config } from '../lib/config.js';
import {
  authenticate,
  authenticateUnitMember,
  requireActor,
} from '../lib/auth.js';
import { CODE_LENGTH } from '../lib/generateInvitationCode.js';
import { canUseInvitation } from '../domain/invitation.js';
import type { InvitationRejectReason } from '@uav/shared';
import { refreshTokensService } from '../services/refreshTokensService.js';
import { generateRefreshToken } from '../lib/generateRefreshToken.js';
import { hashToken } from '../lib/hashToken.js';
import { logoutUserService } from '../services/logoutUserService.js';

const EmailSchema = z.string().trim().toLowerCase().pipe(z.email());
const CodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.string().length(CODE_LENGTH));

const RegisterSchema = z.object({
  email: EmailSchema,
  password: z.string().min(8),
  code: CodeSchema,
});

const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string(),
});

const RefreshSchema = z.object({
  refreshToken: z.string(),
});

const LogoutSchema = z.object({
  refreshToken: z.string(),
});

const MAX_REGISTER_ATTEMPTS = 36;
const MAX_LOGIN_ATTEMPTS = 24;

function statusFor(reason: InvitationRejectReason): number {
  if (reason.code === 'INVITATION_NOT_FOUND') {
    return 404;
  }

  return 409;
}

export async function authRoutes(fastify: FastifyInstance) {
  await fastify.register(rateLimit, { global: false });

  fastify.post(
    '/auth/register',
    {
      config: {
        rateLimit: { max: MAX_REGISTER_ATTEMPTS, timeWindow: '1 hour' },
      },
    },
    async (req, reply) => {
      const result = RegisterSchema.safeParse(req.body);

      if (!result.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: z.flattenError(result.error),
        });
      }

      const { email, password, code } = result.data;

      const invitation = await prisma.invitation.findUnique({
        where: { code },
      });

      const next = canUseInvitation(invitation, new Date());
      if (next.status === 'rejected') {
        return reply
          .status(statusFor(next.reason))
          .send({ error: next.reason.message });
      }

      const existing = await prisma.user.findUnique({
        where: { email },
      });

      if (existing) {
        return reply.status(409).send({
          error: 'Email already registered',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      try {
        const user = await prisma.user.create({
          data: { email, passwordHash },
          select: { id: true, email: true, createdAt: true },
        });

        return reply.status(201).send({ user });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          // P2002 -specific prisma error «Unique constraint failed»
          if (error.code === 'P2002') {
            return reply.status(409).send({
              error: 'Email already registered',
            });
          }
        }

        throw error;
      }
    },
  );

  fastify.post(
    '/auth/login',
    {
      config: {
        rateLimit: { max: MAX_LOGIN_ATTEMPTS, timeWindow: '1 hour' },
      },
    },
    async (req, reply) => {
      const result = LoginSchema.safeParse(req.body);

      if (!result.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: z.flattenError(result.error),
        });
      }

      const { email, password } = result.data;

      const user = await prisma.user.findUnique({
        where: { email },
      });

      // Avoiding timing attack
      const passwordHash =
        user?.passwordHash ?? '$2b$10$invalidhashfortimingprotection';
      const isValid = await bcrypt.compare(password, passwordHash);

      if (!user || !isValid) {
        return reply.status(401).send({
          error: 'Invalid credentials',
        });
      }

      const secret = config.jwtSecret;
      const accessToken = jwt.sign({ userId: user.id }, secret, {
        expiresIn: '1h',
      });

      const refreshToken = generateRefreshToken();

      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(refreshToken),
          expiresAt: new Date(
            Date.now() + config.refreshTokenTtlHours * 60 * 60 * 1000,
          ),
        },
      });

      return reply.status(200).send({
        user: { id: user.id, email: user.email },
        accessToken,
        refreshToken,
      });
    },
  );

  fastify.get(
    '/auth/me',
    { preHandler: [authenticate, authenticateUnitMember] },
    (req) => {
      const { unitId, unitRole } = requireActor(req);
      return { unitId, unitRole };
    },
  );

  fastify.post('/auth/refresh', async (req, reply) => {
    const result = RefreshSchema.safeParse(req.body);

    if (!result.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: z.flattenError(result.error),
      });
    }

    const { refreshToken } = result.data;

    const next = await refreshTokensService(refreshToken, new Date());
    if (next.status === 'rejected') {
      if (next.code === 'REFRESH_TOKEN_ALREADY_USED') {
        req.log.warn({ code: next.code }, 'Refresh token rejected');
      } else {
        req.log.info({ code: next.code }, 'Refresh token rejected');
      }

      return reply.status(401).send({
        error: 'Invalid or expired refresh token',
      });
    }

    return reply.status(200).send({
      accessToken: next.accessToken,
      refreshToken: next.refreshToken,
    });
  });

  fastify.post('/auth/logout', async (req, reply) => {
    const result = LogoutSchema.safeParse(req.body);

    if (!result.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: z.flattenError(result.error),
      });
    }

    const { refreshToken } = result.data;

    const next = await logoutUserService(refreshToken);
    if (next.status === 'rejected') {
      req.log.info({ code: next.code }, 'Logout with unknown refresh token');
    }

    return reply.status(204).send();
  });
}
