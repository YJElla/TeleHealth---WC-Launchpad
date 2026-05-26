import { pool, withTransaction } from '../../../infrastructure/database/pool.js';
import { createAccessToken, createRefreshToken, hashRefreshToken } from '../../../infrastructure/security/token.js';
import { env } from '../../../shared/config/env.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { addDays } from '../../../shared/time.js';

type RefreshRow = {
  id: string;
  user_id: string;
  email: string;
  role: 'patient' | 'doctor' | 'admin';
};

export async function refreshSession(refreshToken: string) {
  return withTransaction(async (client) => {
    const result = await client.query<RefreshRow>(
      `
        SELECT rt.id::text, u.id::text AS user_id, u.email::text, u.role
        FROM auth_refresh_tokens rt
        JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = $1
          AND rt.revoked_at IS NULL
          AND rt.expires_at > now()
          AND u.status = 'active'
          AND u.deleted_at IS NULL
        FOR UPDATE OF rt
      `,
      [hashRefreshToken(refreshToken)]
    );

    const session = result.rows[0];
    if (!session) {
      throw new AppError('InvalidRefreshToken', 'Refresh token is invalid or expired.', 401);
    }

    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE id = $1', [session.id]);

    const nextRefreshToken = createRefreshToken();
    await client.query(
      `
        INSERT INTO auth_refresh_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)
      `,
      [session.user_id, hashRefreshToken(nextRefreshToken), addDays(new Date(), env.REFRESH_TOKEN_TTL_DAYS)]
    );

    return {
      accessToken: createAccessToken({ sub: session.user_id, role: session.role }),
      refreshToken: nextRefreshToken,
      user: {
        id: session.user_id,
        email: session.email,
        role: session.role
      }
    };
  });
}

export async function revokeRefreshToken(refreshToken: string) {
  await pool.query(
    'UPDATE auth_refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
    [hashRefreshToken(refreshToken)]
  );
}
