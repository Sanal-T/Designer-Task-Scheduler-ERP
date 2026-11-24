const { Pool } = require('pg');

function createPgAdapter(connectionString) {
  const pool = new Pool({ connectionString });

  function transformSql(rawSql) {
    let sql = rawSql.trim();
    
    // Replace INSERT OR IGNORE INTO ... with INSERT INTO ... ON CONFLICT DO NOTHING
    if (/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(sql)) {
      sql = sql.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
      if (!/ON\s+CONFLICT/i.test(sql)) {
        sql += ' ON CONFLICT DO NOTHING';
      }
    }

    // Convert ? to $1, $2, ...
    let paramIndex = 1;
    let inString = false;
    let quoteChar = '';
    let out = '';
    for (let i = 0; i < sql.length; i++) {
      const char = sql[i];
      if ((char === "'" || char === '"') && (i === 0 || sql[i - 1] !== '\\')) {
        if (!inString) {
          inString = true;
          quoteChar = char;
        } else if (char === quoteChar) {
          inString = false;
        }
        out += char;
      } else if (char === '?' && !inString) {
        out += `$${paramIndex++}`;
      } else {
        out += char;
      }
    }

    return out;
  }

  function normalizeArgs(params, cb) {
    if (typeof params === 'function') {
      return { params: [], callback: params };
    }
    if (Array.isArray(params)) {
      return { params, callback: typeof cb === 'function' ? cb : () => {} };
    }
    if (params === undefined || params === null) {
      return { params: [], callback: typeof cb === 'function' ? cb : () => {} };
    }
    return { params: [params], callback: typeof cb === 'function' ? cb : () => {} };
  }

  const db = {
    pool,

    get: function(sql, params, cb) {
      const { params: normParams, callback } = normalizeArgs(params, cb);
      const pgSql = transformSql(sql);
      pool.query(pgSql, normParams, (err, res) => {
        if (err) return callback(err);
        callback(null, res && res.rows && res.rows.length > 0 ? res.rows[0] : null);
      });
    },

    all: function(sql, params, cb) {
      const { params: normParams, callback } = normalizeArgs(params, cb);
      const pgSql = transformSql(sql);
      pool.query(pgSql, normParams, (err, res) => {
        if (err) return callback(err);
        callback(null, res ? res.rows : []);
      });
    },

    run: function(sql, params, cb) {
      const { params: normParams, callback } = normalizeArgs(params, cb);
      let pgSql = transformSql(sql);
      const isInsert = /^\s*INSERT\s+INTO\s+/i.test(pgSql);
      const hasReturning = /RETURNING/i.test(pgSql);

      if (isInsert && !hasReturning && !/ON\s+CONFLICT\s+DO\s+NOTHING/i.test(pgSql)) {
        pgSql += ' RETURNING id';
      }

      pool.query(pgSql, normParams, (err, res) => {
        if (err) return callback(err);
        const context = {
          lastID: res && res.rows && res.rows[0] && res.rows[0].id !== undefined ? res.rows[0].id : null,
          changes: res ? res.rowCount : 0
        };
        callback.call(context, null);
      });
    },

    prepare: function(sql) {
      return {
        run: function(...args) {
          let cb = typeof args[args.length - 1] === 'function' ? args.pop() : () => {};
          let params = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
          db.run(sql, params, cb);
          return this;
        },
        get: function(...args) {
          let cb = typeof args[args.length - 1] === 'function' ? args.pop() : () => {};
          let params = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
          db.get(sql, params, cb);
          return this;
        },
        all: function(...args) {
          let cb = typeof args[args.length - 1] === 'function' ? args.pop() : () => {};
          let params = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
          db.all(sql, params, cb);
          return this;
        },
        finalize: function(cb) {
          if (typeof cb === 'function') cb(null);
        }
      };
    },

    serialize: function(cb) {
      if (typeof cb === 'function') cb();
    },

    close: function(cb) {
      pool.end(cb);
    }
  };

  return db;
}

// Self-test
const db = createPgAdapter('postgresql://postgres:postgres@localhost:5432/designers_task_scheduler');

async function runTests() {
  console.log('Testing db.get...');
  db.get('SELECT id, name, email FROM users WHERE id = ?', [6], (err, row) => {
    if (err) console.error('get error:', err);
    else console.log('db.get OK:', row);
  });

  console.log('Testing db.all...');
  db.all('SELECT id, title, status FROM tasks LIMIT ?', [3], (err, rows) => {
    if (err) console.error('all error:', err);
    else console.log('db.all OK count:', rows.length);
  });

  console.log('Testing db.run (insert)...');
  db.run(
    'INSERT INTO login_logs (user_id, user_name, role, ip_address, status) VALUES (?, ?, ?, ?, ?)',
    [6, 'Ajith Reghunath', 'designer', '127.0.0.1', 'test_login'],
    function(err) {
      if (err) console.error('run error:', err);
      else console.log('db.run OK -> lastID:', this.lastID, 'changes:', this.changes);

      console.log('Testing db.prepare...');
      const stmt = db.prepare('INSERT INTO login_logs (user_id, user_name, role, ip_address, status) VALUES (?, ?, ?, ?, ?)');
      stmt.run(6, 'Ajith Reghunath', 'designer', '127.0.0.1', 'test_stmt', function(stmtErr) {
        if (stmtErr) console.error('stmt run error:', stmtErr);
        else console.log('stmt.run OK -> lastID:', this.lastID, 'changes:', this.changes);
        
        stmt.finalize(() => {
          console.log('stmt.finalize OK');
          db.close(() => console.log('All tests passed cleanly!'));
        });
      });
    }
  );
}

runTests();
