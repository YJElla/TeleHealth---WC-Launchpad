import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { ZodError } from 'zod';
import { pool } from './infrastructure/database/pool.js';
import { registerAppointmentRoutes } from './interfaces/http/routes/appointment.routes.js';
import { registerAuthDecorator } from './interfaces/http/plugins/authenticate.js';
import { registerAuthRoutes } from './interfaces/http/routes/auth.routes.js';
import { registerCatalogRoutes } from './interfaces/http/routes/catalog.routes.js';
import { registerDoctorRoutes } from './interfaces/http/routes/doctor.routes.js';
import { env } from './shared/config/env.js';
import { AppError } from './shared/errors/app-error.js';
import { registerHealthRoutes } from './interfaces/http/routes/health.routes.js';

const server = Fastify({
  logger: {
    level: env.NODE_ENV === 'test' ? 'silent' : 'info'
  }
});

await server.register(helmet);
await server.register(cors, {
  origin: true,
  credentials: true
});

await registerAuthDecorator(server);
await registerHealthRoutes(server);
await registerAuthRoutes(server);
await registerCatalogRoutes(server);
await registerDoctorRoutes(server);
await registerAppointmentRoutes(server);

server.setErrorHandler((error, _request, reply) => {
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: 'ValidationError',
      message: 'Request validation failed.',
      issues: error.issues
    });
  }

  const statusCode = error instanceof AppError
    ? error.statusCode
    : 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : 500;

  server.log.error(error);

  return reply.status(statusCode).send({
    error: error instanceof AppError ? error.code : statusCode >= 500 ? 'InternalServerError' : error.name,
    message: statusCode >= 500 ? 'Something went wrong.' : error.message
  });
});

server.addHook('onClose', async () => {
  await pool.end();
});

await server.listen({
  port: env.API_PORT,
  host: '0.0.0.0'
});
