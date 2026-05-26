import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { bookAppointment } from '../../../application/use-cases/appointments/book-appointment.js';
import { listMyAppointments } from '../../../application/use-cases/appointments/list-my-appointments.js';
import { AppError } from '../../../shared/errors/app-error.js';

const bookAppointmentSchema = z.object({
  doctorId: z.string().uuid(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  concern: z.string().min(1).max(4000).optional()
});

export async function registerAppointmentRoutes(server: FastifyInstance) {
  server.get('/appointments', { preHandler: server.authenticate }, async (request) => {
    if (!request.user) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    return listMyAppointments(request.user);
  });

  server.post('/appointments', { preHandler: server.authenticate }, async (request, reply) => {
    if (!request.user) {
      throw new AppError('Unauthorized', 'Authorization token is required.', 401);
    }

    const input = bookAppointmentSchema.parse(request.body);
    const result = await bookAppointment(request.user, {
      doctorId: input.doctorId,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      concern: input.concern
    });

    return reply.status(201).send(result);
  });
}
