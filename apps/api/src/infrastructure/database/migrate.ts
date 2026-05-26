import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './pool.js';

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

await withTransaction(async (client) => {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const applied = await client.query<{ filename: string }>('SELECT filename FROM schema_migrations');
  const appliedNames = new Set(applied.rows.map((row) => row.filename));
  const baseline = await client.query<{ exists: boolean }>(
    "SELECT to_regclass('public.users') IS NOT NULL AS exists"
  );
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  if (baseline.rows[0]?.exists && appliedNames.size === 0 && files.includes('001_initial_schema.sql')) {
    await client.query(
      'INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING',
      ['001_initial_schema.sql']
    );
    appliedNames.add('001_initial_schema.sql');
    console.log('Baselined existing database at 001_initial_schema.sql');
  }

  for (const file of files) {
    if (appliedNames.has(file)) {
      continue;
    }

    const sql = (await readFile(join(migrationsDir, file), 'utf8'))
      .replace(/^\s*BEGIN;\s*/i, '')
      .replace(/\s*COMMIT;\s*$/i, '');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    console.log(`Applied ${file}`);
  }
});

await pool.end();
