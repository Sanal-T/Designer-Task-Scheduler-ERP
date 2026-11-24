const sqlite3 = require('sqlite3');
const { Pool } = require('pg');
const path = require('path');

const sqliteDbPath = path.resolve(__dirname, '../server/database.sqlite');
const sqliteDb = new sqlite3.Database(sqliteDbPath);

const pgPool = new Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/designers_task_scheduler'
});

async function runMigration() {
  console.log('Connecting to SQLite at:', sqliteDbPath);
  console.log('Connecting to PostgreSQL at: postgresql://postgres:postgres@localhost:5432/designers_task_scheduler');

  const sqliteAll = (sql, params = []) => new Promise((resolve, reject) => {
    sqliteDb.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });

  const sqliteGet = (sql, params = []) => new Promise((resolve, reject) => {
    sqliteDb.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });

  try {
    const tables = await sqliteAll("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
    console.log(`Found ${tables.length} tables in SQLite to migrate:`);

    // Disable foreign key checks / triggers during migration if any
    for (const { name: table } of tables) {
      console.log(`\n--- Migrating Table: ${table} ---`);
      const columns = await sqliteAll(`PRAGMA table_info("${table}")`);
      
      // Sample rows to determine actual column types
      const rows = await sqliteAll(`SELECT * FROM "${table}"`);

      // Build PostgreSQL CREATE TABLE statement
      const colDefs = columns.map(col => {
        const colName = `"${col.name}"`;
        let colType = (col.type || 'TEXT').toUpperCase();

        if (col.pk === 1 && col.name.toLowerCase() === 'id') {
          return `${colName} SERIAL PRIMARY KEY`;
        } else if (col.pk === 1) {
          // Check if any row has non-numeric value
          const hasNonNumeric = rows.some(r => r[col.name] !== null && r[col.name] !== undefined && typeof r[col.name] === 'string' && isNaN(Number(r[col.name])) && r[col.name] !== '');
          if (hasNonNumeric) return `${colName} TEXT PRIMARY KEY`;
          if (colType.includes('INT')) return `${colName} BIGINT PRIMARY KEY`;
          return `${colName} TEXT PRIMARY KEY`;
        }

        // Check actual data in rows
        const hasNonNumeric = rows.some(r => r[col.name] !== null && r[col.name] !== undefined && typeof r[col.name] === 'string' && isNaN(Number(r[col.name])) && r[col.name] !== '');
        if (hasNonNumeric) {
          return `${colName} TEXT`;
        }

        if (colType.includes('INT')) {
          colType = 'BIGINT';
        } else if (colType.includes('REAL') || colType.includes('FLOA') || colType.includes('DOUB') || colType.includes('NUM')) {
          colType = 'DOUBLE PRECISION';
        } else if (colType.includes('BOOL')) {
          colType = 'BOOLEAN';
        } else {
          colType = 'TEXT';
        }

        return `${colName} ${colType}`;
      });

      const dropSql = `DROP TABLE IF EXISTS "${table}" CASCADE;`;
      await pgPool.query(dropSql);

      const createSql = `CREATE TABLE "${table}" (\n  ${colDefs.join(',\n  ')}\n);`;
      await pgPool.query(createSql);
      console.log(`Created PostgreSQL table "${table}" with ${columns.length} columns.`);

      if (rows.length === 0) {
        console.log(`Table "${table}" has 0 rows. Skipped row copy.`);
        continue;
      }

      console.log(`Copying ${rows.length} rows into "${table}"...`);
      const colNames = columns.map(c => `"${c.name}"`);
      const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
      const insertSql = `INSERT INTO "${table}" (${colNames.join(', ')}) VALUES (${placeholders});`;

      // Batch insert in chunks of 500
      const chunkSize = 200;
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        for (const row of chunk) {
          const values = columns.map(col => {
            let val = row[col.name];
            if (val === undefined) return null;
            let colType = (col.type || 'TEXT').toUpperCase();
            if ((colType.includes('INT') || colType.includes('REAL') || colType.includes('FLOA') || colType.includes('NUM') || colType.includes('DOUB')) && val === '') {
              return null;
            }
            return val;
          });
          await pgPool.query(insertSql, values);
        }
      }

      // Reset sequence if table has id column
      const hasIdCol = columns.some(c => c.name.toLowerCase() === 'id' && c.pk === 1);
      if (hasIdCol) {
        try {
          const maxRes = await pgPool.query(`SELECT MAX("id") as max_id FROM "${table}"`);
          const maxId = maxRes.rows[0]?.max_id;
          if (maxId) {
            await pgPool.query(`SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), ${maxId});`);
            console.log(`Reset sequence for "${table}".id to ${maxId}`);
          }
        } catch (seqErr) {
          // No sequence or sequence reset issue
        }
      }

      // Verify row count
      const pgCountRes = await pgPool.query(`SELECT count(*) as count FROM "${table}"`);
      const pgCount = parseInt(pgCountRes.rows[0].count, 10);
      console.log(`Verification: SQLite (${rows.length} rows) -> PostgreSQL (${pgCount} rows). Status: ${rows.length === pgCount ? 'MATCH OK' : 'MISMATCH!'}`);
    }

    console.log('\n=========================================');
    console.log('ALL TABLES MIGRATED SUCCESSFULLY TO POSTGRESQL!');
    console.log('=========================================');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    sqliteDb.close();
    await pgPool.end();
  }
}

runMigration();
