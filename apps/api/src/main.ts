import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { env } from './shared/config/env.js';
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

await registerHealthRoutes(server);

server.setErrorHandler((error, _request, reply) => {
  const statusCode = 'statusCode' in error && typeof error.statusCode === 'number'
    ? error.statusCode
    : 500;

  server.log.error(error);

  return reply.status(statusCode).send({
    error: statusCode >= 500 ? 'InternalServerError' : error.name,
    message: statusCode >= 500 ? 'Something went wrong.' : error.message
  });
});

await server.listen({
  port: env.API_PORT,
  host: '0.0.0.0'
});
