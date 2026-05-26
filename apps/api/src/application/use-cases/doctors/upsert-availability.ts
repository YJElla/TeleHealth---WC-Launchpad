import { withTransaction } from '../../../infrastructure/database/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

type AvailabilityRuleInput = {
  weekday: number;
  startsAt: string;
  endsAt: string;
  slotMinutes?: number;
  timezone?: string;
  isActive?: boolean;
};

export async function replaceMyAvailability(user: AuthenticatedUser, rules: AvailabilityRuleInput[]) {
  if (user.role !== 'doctor') {
    throw new AppError('Forbidden', 'Only doctors can manage availability.', 403);
  }

  return withTransaction(async (client) => {
    const profile = await client.query<{ id: string }>(
      'SELECT id::text FROM doctor_profiles WHERE user_id = $1',
      [user.id]
    );
    const doctor = profile.rows[0];
    if (!doctor) {
      throw new AppError('DoctorProfileRequired', 'Create a doctor profile before setting availability.', 409);
    }

    await client.query('DELETE FROM doctor_availability_rules WHERE doctor_id = $1', [doctor.id]);

    for (const rule of rules) {
      await client.query(
        `
          INSERT INTO doctor_availability_rules (
            doctor_id,
            weekday,
            starts_at,
            ends_at,
            slot_minutes,
            timezone,
            is_active
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
          doctor.id,
          rule.weekday,
          rule.startsAt,
          rule.endsAt,
          rule.slotMinutes ?? 30,
          rule.timezone ?? 'Asia/Manila',
          rule.isActive ?? true
        ]
      );
    }

    return { doctorId: doctor.id, ruleCount: rules.length };
  });
}
