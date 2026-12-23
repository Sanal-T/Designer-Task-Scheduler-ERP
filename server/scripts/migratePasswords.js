// Run explicitly against a restored Scheduler database. No dotenv or default connection.
const { Client } = require('pg');
const { hash } = require('../services/passwords');

async function migrate(db) {
  await db.query('BEGIN');
  try {
    const { rows } = await db.query("SELECT id, password FROM users WHERE password IS NOT NULL AND password <> '' AND password NOT LIKE 'scrypt$%' FOR UPDATE");
    for (const row of rows) {
      await db.query('UPDATE users SET password = $1 WHERE id = $2', [hash(row.password), row.id]);
    }
    await db.query('COMMIT');
    return rows.length;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
}

if (require.main === module) {
  const connectionString = process.env.SCHEDULER_MIGRATION_URL;
  if (!connectionString || process.argv[2] !== '--apply') throw new Error('Set SCHEDULER_MIGRATION_URL and pass --apply.');
  const db = new Client({ connectionString });
  db.connect().then(() => migrate(db)).then(count => console.log('Updated accounts', count))
    .catch(error => { console.error('Migration failed', error.code); process.exitCode = 1; })
    .finally(() => db.end());
}
module.exports = migrate;
