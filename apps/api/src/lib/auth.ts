import type { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { prisma } from './prisma.js';
import type { Actor } from '../domain/actor.js';
import { hashToken } from './hashToken.js';

export async function authenticate(req: FastifyRequest, reply: FastifyReply) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({
      error: 'Missing or invalid token',
    });
  }

  const secret = config.jwtSecret;
  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, secret) as { userId: string };
    req.userId = payload.userId;
  } catch (e) {
    return reply.status(401).send({ error: 'Invalid or expired token' });
  }
}

export async function authenticateWs(req: FastifyRequest, reply: FastifyReply) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  const secret = config.jwtSecret;
  const token = url.searchParams.get('token');

  if (!token) {
    return reply.status(401).send({
      error: 'Missing or invalid token',
    });
  }

  try {
    const payload = jwt.verify(token, secret) as {
      userId: string;
      exp: number;
    };
    req.accessTokenExpiresAt = new Date(payload.exp * 1000);
    req.userId = payload.userId;
  } catch (e) {
    return reply.status(401).send({ error: 'Invalid or expired token' });
  }
}

export async function authenticateUnitMember(
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const { userId } = req;

  if (!userId) {
    throw new Error('authenticate must run first');
  }

  const unitMember = await prisma.unitMember.findUnique({
    where: { userId },
  });

  if (unitMember === null) {
    return reply.status(401).send({ error: 'Unit member not found' });
  }

  req.unitId = unitMember.unitId;
  req.unitRole = unitMember.unitRole;
}

export async function authenticateDrone(
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({
      error: 'Missing or invalid key',
    });
  }

  const key = authHeader.slice(7);
  const keyHash = hashToken(key);

  const drone = await prisma.drone.findUnique({
    where: { keyHash },
  });

  if (drone === null) {
    return reply.status(401).send({ error: 'Drone not found' });
  }

  req.droneId = drone.id;
}

export async function authorizeCommander(
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const { unitRole } = req;

  if (!unitRole) {
    throw new Error('authenticateUnitMember must run first');
  }

  if (unitRole !== 'COMMANDER') {
    return reply.status(403).send({ error: 'Commander role required' });
  }
}

export const requireActor = (req: FastifyRequest): Actor => {
  const { userId, unitId, unitRole } = req;

  if (!userId || !unitId || !unitRole) {
    throw new Error('authenticateUnitMember must run first');
  }

  return { userId, unitId, unitRole };
};
