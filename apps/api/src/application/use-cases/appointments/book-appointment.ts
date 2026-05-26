import { withTransaction } from '../../../infrastructure/database/pool.js';
import { encryptJson } from '../../../infrastructure/security/encryption.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { AuthenticatedUser } from '../../../shared/http/authenticated-user.js';

type BookAppointmentInput = {
  doctorId: string;
  startsAt: Date;
  endsAt: Date;
  concern?: string;
};

export async function bookAppointment(user: AuthenticatedUser, input: BookAppointmentInput) {
  if (user.role !== 'patient') {
    throw new AppError('Forbidden', 'Only patients can book appointments.', 403);
  }

  if (input.endsAt <= input.startsAt) {
    throw new AppError('InvalidAppointmentTime', 'Appointment end time must be after start time.', 400);
  }

  return withTransaction(async (client) => {
    const patient = await client.query<{ id: string }>(
      'SELECT id::text FROM patient_profiles WHERE user_id = $1',
      [user.id]
    );
    if (!patient.rows[0]) {
      throw new AppError('PatientProfileRequired', 'Create a patient profile before booking.', 409);
    }

    const doctor = await client.query<{ id: string }>(
      `
        SELECT dp.id::text
        FROM doctor_profiles dp
        JOIN users u ON u.id = dp.user_id
        WHERE dp.id = $1 AND dp.is_accepting_patients = true AND u.status = 'active'
      `,
      [input.doctorId]
    );
    if (!doctor.rows[0]) {
      throw new AppError('DoctorUnavailable', 'Doctor is not accepting appointments.', 404);
    }

    const encryptedConcern = input.concern
      ? encryptJson({ concern: input.concern })
      : undefined;

    try {
      const appointment = await client.query<{ id: string }>(
        `
          INSERT INTO appointments (
            patient_id,
            doctor_id,
            status,
            starts_at,
            ends_at,
            patient_concern_ciphertext,
            patient_concern_nonce,
            patient_concern_tag,
            encryption_key_id,
            created_by_user_id
          )
          VALUES ($1, $2, 'confirmed', $3, $4, $5, $6, $7, $8, $9)
          RETURNING id::text
        `,
        [
          patient.rows[0].id,
          input.doctorId,
          input.startsAt,
          input.endsAt,
          encryptedConcern?.ciphertext ?? null,
          encryptedConcern?.nonce ?? null,
          encryptedConcern?.tag ?? null,
          encryptedConcern?.encryptionKeyId ?? null,
          user.id
        ]
      );

      await client.query(
        `
          INSERT INTO notifications (recipient_user_id, appointment_id, type, channel, title)
          SELECT dp.user_id, $1, 'appointment_booked', 'in_app', 'New appointment booked'
          FROM doctor_profiles dp
          WHERE dp.id = $2
        `,
        [appointment.rows[0].id, input.doctorId]
      );

      return { id: appointment.rows[0].id };
    } catch (error) {
      if (error instanceof Error && error.message.includes('appointments_doctor_no_overlap')) {
        throw new AppError('AppointmentSlotUnavailable', 'The selected consultation time is no longer available.', 409);
      }
      throw error;
    }
  });
}
