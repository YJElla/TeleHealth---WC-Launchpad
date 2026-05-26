import type { FastifyInstance } from 'fastify';

export async function registerHealthRoutes(server: FastifyInstance) {
  server.get('/health', async () => ({
    status: 'ok',
    service: 'telehealth-api'
  }));
}
