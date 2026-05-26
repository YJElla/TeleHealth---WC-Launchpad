import { pool } from '../../../infrastructure/database/pool.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

export async function listMyAppointments(user: AuthenticatedUser) {
  const joinColumn = user.role === 'doctor' ? 'doctor_id' : 'patient_id';
  const profileTable = user.role === 'doctor' ? 'doctor_profiles' : 'patient_profiles';

  const result = await pool.query(
    `
      WITH actor_profile AS (
        SELECT id FROM ${profileTable} WHERE user_id = $1
      )
      SELECT
        a.id::text,
        a.status,
        a.starts_at,
        a.ends_at,
        patient.display_name AS patient_name,
        doctor.display_name AS doctor_name,
        doctor.id::text AS doctor_id,
        patient.id::text AS patient_id
      FROM appointments a
      JOIN actor_profile ap ON ap.id = a.${joinColumn}
      JOIN patient_profiles patient ON patient.id = a.patient_id
      JOIN doctor_profiles doctor ON doctor.id = a.doctor_id
      ORDER BY a.starts_at DESC
    `,
    [user.id]
  );

  return result.rows;
}
