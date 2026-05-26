import { addDays } from '../../../shared/time.js';
import { withTransaction } from '../../../infrastructure/database/pool.js';
import { verifyGoogleIdToken } from '../../../infrastructure/security/google-id-token.js';
import { createAccessToken, createRefreshToken, hashRefreshToken } from '../../../infrastructure/security/token.js';
import { env } from '../../../shared/config/env.js';
import { AppError } from '../../../shared/errors/app-error.js';

type GoogleSignInInput = {
  idToken: string;
  role?: 'patient' | 'doctor';
  displayName?: string;
  timezone?: string;
};

type UserRow = {
  id: string;
  email: string;
  role: 'patient' | 'doctor' | 'admin';
};

export async function googleSignIn(input: GoogleSignInInput) {
  const googleUser = await verifyGoogleIdToken(input.idToken);
  const requestedRole = input.role ?? 'patient';

  return withTransaction(async (client) => {
    const existing = await client.query<UserRow>(
      'SELECT id::text, email::text, role FROM users WHERE google_sub = $1 OR email = $2 LIMIT 1',
      [googleUser.googleSub, googleUser.email]
    );

    let user = existing.rows[0];
    if (!user) {
      const inserted = await client.query<UserRow>(
        `
          INSERT INTO users (email, google_sub, role, status, email_verified_at, last_login_at)
          VALUES ($1, $2, $3, 'active', now(), now())
          RETURNING id::text, email::text, role
        `,
        [googleUser.email, googleUser.googleSub, requestedRole]
      );
      user = inserted.rows[0];
    } else {
      await client.query(
        `
          UPDATE users
          SET google_sub = COALESCE(google_sub, $2),
              email_verified_at = COALESCE(email_verified_at, now()),
              last_login_at = now()
          WHERE id = $1
        `,
        [user.id, googleUser.googleSub]
      );
    }

    if (user.role !== requestedRole && existing.rowCount === 0) {
      throw new AppError('InvalidRole', 'Unable to assign the requested account role.', 400);
    }

    const displayName = input.displayName ?? googleUser.name ?? googleUser.email.split('@')[0];
    if (user.role === 'patient') {
      await client.query(
        `
          INSERT INTO patient_profiles (user_id, display_name, profile_photo_url, timezone)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (user_id) DO NOTHING
        `,
        [user.id, displayName, googleUser.picture, input.timezone ?? 'Asia/Manila']
      );
    }

    if (user.role === 'doctor') {
      await client.query(
        `
          INSERT INTO doctor_profiles (user_id, display_name, profile_photo_url, timezone)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (user_id) DO NOTHING
        `,
        [user.id, displayName, googleUser.picture, input.timezone ?? 'Asia/Manila']
      );
    }

    const refreshToken = createRefreshToken();
    await client.query(
      `
        INSERT INTO auth_refresh_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)
      `,
      [user.id, hashRefreshToken(refreshToken), addDays(new Date(), env.REFRESH_TOKEN_TTL_DAYS)]
    );

    return {
      accessToken: createAccessToken({ sub: user.id, role: user.role }),
      refreshToken,
      user
    };
  });
}
