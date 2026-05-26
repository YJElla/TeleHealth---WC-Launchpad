import { pool } from '../../../infrastructure/database/pool.js';

type Slot = {
  startsAt: string;
  endsAt: string;
};

function combineDateAndTime(date: Date, time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const next = new Date(date);
  next.setUTCHours(hours, minutes, 0, 0);
  return next;
}

export async function listAvailabilitySlots(doctorId: string, from: Date, to: Date) {
  const [rulesResult, appointmentsResult, timeOffResult] = await Promise.all([
    pool.query<{
      weekday: number;
      starts_at: string;
      ends_at: string;
      slot_minutes: number;
    }>(
      `
        SELECT weekday, starts_at::text, ends_at::text, slot_minutes
        FROM doctor_availability_rules
        WHERE doctor_id = $1 AND is_active = true
      `,
      [doctorId]
    ),
    pool.query<{ starts_at: Date; ends_at: Date }>(
      `
        SELECT starts_at, ends_at
        FROM appointments
        WHERE doctor_id = $1
          AND status IN ('requested', 'confirmed', 'in_progress')
          AND starts_at < $3
          AND ends_at > $2
      `,
      [doctorId, from, to]
    ),
    pool.query<{ starts_at: Date; ends_at: Date }>(
      `
        SELECT starts_at, ends_at
        FROM doctor_time_off
        WHERE doctor_id = $1
          AND starts_at < $3
          AND ends_at > $2
      `,
      [doctorId, from, to]
    )
  ]);

  const blockedRanges = [...appointmentsResult.rows, ...timeOffResult.rows];
  const slots: Slot[] = [];
  const cursor = new Date(from);
  cursor.setUTCHours(0, 0, 0, 0);

  while (cursor < to) {
    const weekday = cursor.getUTCDay();
    const rules = rulesResult.rows.filter((rule) => rule.weekday === weekday);

    for (const rule of rules) {
      let slotStart = combineDateAndTime(cursor, rule.starts_at);
      const ruleEnd = combineDateAndTime(cursor, rule.ends_at);

      while (slotStart < ruleEnd) {
        const slotEnd = new Date(slotStart.getTime() + rule.slot_minutes * 60_000);
        const isInsideWindow = slotStart >= from && slotEnd <= to && slotEnd <= ruleEnd;
        const isBlocked = blockedRanges.some((range) => slotStart < range.ends_at && slotEnd > range.starts_at);

        if (isInsideWindow && !isBlocked) {
          slots.push({
            startsAt: slotStart.toISOString(),
            endsAt: slotEnd.toISOString()
          });
        }

        slotStart = slotEnd;
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return slots;
}
