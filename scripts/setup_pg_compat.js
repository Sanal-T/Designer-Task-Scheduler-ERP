const { Pool } = require('pg');

async function setupCompat(dbName) {
  const pool = new Pool({
    connectionString: `postgresql://postgres:postgres@localhost:5432/${dbName}`
  });

  const sql = `
    CREATE OR REPLACE FUNCTION datetime(t text, diff text DEFAULT '') RETURNS timestamptz AS $func$
    BEGIN
      IF diff = '' OR diff IS NULL THEN RETURN NOW();
      ELSIF diff = '-15 minutes' THEN RETURN NOW() - INTERVAL '15 minutes';
      ELSIF diff LIKE '-% minutes' THEN RETURN NOW() - (SUBSTRING(diff FROM 2 FOR LENGTH(diff)-9)::int * INTERVAL '1 minute');
      ELSIF diff LIKE '+% minutes' THEN RETURN NOW() + (SUBSTRING(diff FROM 2 FOR LENGTH(diff)-9)::int * INTERVAL '1 minute');
      ELSE RETURN NOW();
      END IF;
    END;
    $func$ LANGUAGE plpgsql;
  `;

  try {
    await pool.query(sql);
    const res = await pool.query("SELECT datetime('now', '-15 minutes') AS test_time");
    console.log(`[${dbName}] datetime function OK:`, res.rows[0].test_time);
  } catch (err) {
    console.error(`[${dbName}] Error:`, err.message);
  } finally {
    await pool.end();
  }
}

async function main() {
  await setupCompat('designers_task_scheduler');
  await setupCompat('avora');
}

main();
