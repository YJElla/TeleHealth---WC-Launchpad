import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './pool.js';

const seedsDir = join(dirname(fileURLToPath(import.meta.url)), 'seeds');

await withTransaction(async (client) => {
  const files = (await readdir(seedsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = (await readFile(join(seedsDir, file), 'utf8'))
      .replace(/^\s*BEGIN;\s*/i, '')
      .replace(/\s*COMMIT;\s*$/i, '');
    await client.query(sql);
    console.log(`Seeded ${file}`);
  }
});

await pool.end();
