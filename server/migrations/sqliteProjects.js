// SQLite lacks ADD COLUMN IF NOT EXISTS. Reuse the PostgreSQL migration
// with column checks so upgrades can be run again without rewriting history.
const fs = require('node:fs');
const path = require('node:path');
module.exports = function migrateProjects(db, done = err => { if (err) throw err; }) {
  const sql = fs.readFileSync(path.join(__dirname, '006_project_tasks.sql'), 'utf8');
  db.all("SELECT 'tasks' AS tbl, name FROM pragma_table_info('tasks') UNION ALL SELECT 'task_time_logs', name FROM pragma_table_info('task_time_logs')", (err, columns) => {
    if (err) return done(err);
    const migration = sql.replace(/ALTER TABLE (\w+) ADD COLUMN IF NOT EXISTS (\w+)[^;]*;/g,
      (statement, table, column) => columns.some(c => c.tbl === table && c.name === column)
        ? '' : statement.replace('IF NOT EXISTS ', ''));
    db.exec(migration, done);
  });
};
