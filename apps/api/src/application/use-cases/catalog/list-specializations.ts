import { pool } from '../../../infrastructure/database/pool.js';

export async function listSpecializations() {
  const result = await pool.query(
    `
      SELECT id::text, name, slug, description
      FROM specializations
      ORDER BY name ASC
    `
  );

  return result.rows;
}
