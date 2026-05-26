import { withTransaction } from '../../../infrastructure/database/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

type UpsertDoctorProfileInput = {
  displayName: string;
  bio?: string;
  yearsExperience?: number;
  consultationFeeCents?: number;
  timezone?: string;
  isAcceptingPatients?: boolean;
  specializationIds?: string[];
};

export async function upsertDoctorProfile(user: AuthenticatedUser, input: UpsertDoctorProfileInput) {
  if (user.role !== 'doctor') {
    throw new AppError('Forbidden', 'Only doctors can manage doctor profiles.', 403);
  }

  return withTransaction(async (client) => {
    const profile = await client.query<{ id: string }>(
      `
        INSERT INTO doctor_profiles (
          user_id,
          display_name,
          bio,
          years_experience,
          consultation_fee_cents,
          timezone,
          is_accepting_patients
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (user_id) DO UPDATE SET
          display_name = EXCLUDED.display_name,
          bio = EXCLUDED.bio,
          years_experience = EXCLUDED.years_experience,
          consultation_fee_cents = EXCLUDED.consultation_fee_cents,
          timezone = EXCLUDED.timezone,
          is_accepting_patients = EXCLUDED.is_accepting_patients
        RETURNING id::text
      `,
      [
        user.id,
        input.displayName,
        input.bio ?? null,
        input.yearsExperience ?? 0,
        input.consultationFeeCents ?? 0,
        input.timezone ?? 'Asia/Manila',
        input.isAcceptingPatients ?? true
      ]
    );

    const doctorId = profile.rows[0].id;
    if (input.specializationIds) {
      await client.query('DELETE FROM doctor_specializations WHERE doctor_id = $1', [doctorId]);

      for (const [index, specializationId] of input.specializationIds.entries()) {
        await client.query(
          `
            INSERT INTO doctor_specializations (doctor_id, specialization_id, is_primary)
            VALUES ($1, $2, $3)
          `,
          [doctorId, specializationId, index === 0]
        );
      }
    }

    return { id: doctorId };
  });
}
