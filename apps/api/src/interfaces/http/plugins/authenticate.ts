import type { FastifyInstance, FastifyRequest } from 'fastify';
import { pool } from '../../../infrastructure/database/pool.js';
import { verifyAccessToken } from '../../../infrastructure/security/token.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

export async function registerAuthDecorator(server: FastifyInstance) {
  server.decorateRequest('user', undefined);
  server.decorate('authenticate', async (request: FastifyRequest) => {
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    if (!token) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    let payload: { sub: string };
    try {
      payload = verifyAccessToken<{ sub: string }>(token);
    } catch {
      throw new AppError('Unauthorized', 'Authorization token is invalid or expired.', 401);
    }

    const result = await pool.query<AuthenticatedUser>(
      `
        SELECT id::text, email::text, role
        FROM users
        WHERE id = $1 AND deleted_at IS NULL AND status = 'active'
      `,
      [payload.sub]
    );

    const user = result.rows[0];
    if (!user) {
      throw new AppError('Unauthorized', 'User account is not active.', 401);
    }

    request.user = user;
  });
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate(request: FastifyRequest): Promise<void>;
  }
}
