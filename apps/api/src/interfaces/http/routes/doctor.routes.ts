import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { listAvailabilitySlots } from '../../../application/use-cases/doctors/list-availability-slots.js';
import { listDoctors } from '../../../application/use-cases/doctors/list-doctors.js';
import { replaceMyAvailability } from '../../../application/use-cases/doctors/upsert-availability.js';
import { upsertDoctorProfile } from '../../../application/use-cases/doctors/upsert-doctor-profile.js';
import { AppError } from '../../../shared/errors/app-error.js';

const doctorQuerySchema = z.object({
  specializationSlug: z.string().optional(),
  specializationId: z.string().uuid().optional(),
  q: z.string().min(1).max(100).optional()
});

const profileSchema = z.object({
  displayName: z.string().min(1).max(160),
  bio: z.string().max(3000).optional(),
  yearsExperience: z.number().int().min(0).optional(),
  consultationFeeCents: z.number().int().min(0).optional(),
  timezone: z.string().min(1).max(80).optional(),
  isAcceptingPatients: z.boolean().optional(),
  specializationIds: z.array(z.string().uuid()).max(10).optional()
});

const availabilitySchema = z.object({
  rules: z.array(z.object({
    weekday: z.number().int().min(0).max(6),
    startsAt: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    endsAt: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    slotMinutes: z.number().int().min(15).max(120).optional(),
    timezone: z.string().min(1).max(80).optional(),
    isActive: z.boolean().optional()
  })).max(30)
});

const availabilityQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime()
});

export async function registerDoctorRoutes(server: FastifyInstance) {
  server.get('/doctors', async (request) => {
    const filters = doctorQuerySchema.parse(request.query);
    return listDoctors(filters);
  });

  server.put('/doctors/me', { preHandler: server.authenticate }, async (request) => {
    if (!request.user) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    const input = profileSchema.parse(request.body);
    return upsertDoctorProfile(request.user, input);
  });

  server.put('/doctors/me/availability', { preHandler: server.authenticate }, async (request) => {
    if (!request.user) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    const input = availabilitySchema.parse(request.body);
    return replaceMyAvailability(request.user, input.rules);
  });

  server.get('/doctors/:doctorId/availability', async (request) => {
    const params = z.object({ doctorId: z.string().uuid() }).parse(request.params);
    const query = availabilityQuerySchema.parse(request.query);
    return listAvailabilitySlots(params.doctorId, new Date(query.from), new Date(query.to));
  });
}
