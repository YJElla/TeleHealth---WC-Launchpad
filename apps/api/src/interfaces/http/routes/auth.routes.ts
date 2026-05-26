import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { googleSignIn } from '../../../application/use-cases/auth/google-sign-in.js';
import { getMe } from '../../../application/use-cases/auth/get-me.js';
import { refreshSession, revokeRefreshToken } from '../../../application/use-cases/auth/refresh-session.js';
import { AppError } from '../../../shared/errors/app-error.js';

const googleSignInSchema = z.object({
  idToken: z.string().min(1),
  role: z.enum(['patient', 'doctor']).optional(),
  displayName: z.string().min(1).max(160).optional(),
  timezone: z.string().min(1).max(80).optional()
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1)
});

export async function registerAuthRoutes(server: FastifyInstance) {
  server.post('/auth/google', async (request, reply) => {
    const input = googleSignInSchema.parse(request.body);
    const result = await googleSignIn(input);
    return reply.status(201).send(result);
  });

  server.post('/auth/refresh', async (request) => {
    const input = refreshSchema.parse(request.body);
    return refreshSession(input.refreshToken);
  });

  server.post('/auth/logout', async (request, reply) => {
    const input = refreshSchema.parse(request.body);
    await revokeRefreshToken(input.refreshToken);
    return reply.status(204).send();
  });

  server.get('/me', { preHandler: server.authenticate }, async (request) => {
    if (!request.user) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    return getMe(request.user);
  });
}
