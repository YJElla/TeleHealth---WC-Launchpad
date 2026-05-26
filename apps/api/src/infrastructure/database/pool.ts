import pg from 'pg';
import { env } from '../../shared/config/env.js';

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 10
});

export type DbClient = pg.Pool | pg.PoolClient;

export async function withTransaction<T>(work: (client: pg.PoolClient) => Promise<T>) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
