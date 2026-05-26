import { pool } from '../../../infrastructure/database/pool.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

export async function getMe(user: AuthenticatedUser) {
  const profileTable = user.role === 'doctor' ? 'doctor_profiles' : 'patient_profiles';
  const result = await pool.query(
    `
      SELECT
        u.id::text,
        u.email::text,
        u.role,
        u.status,
        u.email_verified_at,
        p.id::text AS profile_id,
        p.display_name,
        p.profile_photo_url,
        p.timezone
      FROM users u
      LEFT JOIN ${profileTable} p ON p.user_id = u.id
      WHERE u.id = $1
    `,
    [user.id]
  );

  return result.rows[0];
}
