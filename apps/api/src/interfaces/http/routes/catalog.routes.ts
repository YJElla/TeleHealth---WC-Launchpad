import type { FastifyInstance } from 'fastify';
import { listSpecializations } from '../../../application/use-cases/catalog/list-specializations.js';

export async function registerCatalogRoutes(server: FastifyInstance) {
  server.get('/specializations', async () => listSpecializations());
}
