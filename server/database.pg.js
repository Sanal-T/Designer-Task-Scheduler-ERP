const { Pool, types } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// Automatically parse BIGINT (INT8, OID 20) as JavaScript Number instead of string to prevent string concatenation bugs
types.setTypeParser(types.builtins.INT8, (val) => {
  return val === null ? null : parseInt(val, 10);
});

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/designers_task_scheduler';

const pool = new Pool({
  connectionString,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]:', err.message);
});

console.log('[PostgreSQL] Connected to database:', connectionString.replace(/:[^:@]+@/, ':****@'));

function transformSql(rawSql) {
  let sql = rawSql.trim();

  // Transform INSERT OR REPLACE for accounts_channel_members
  if (/^\s*INSERT\s+OR\s+REPLACE\s+INTO\s+accounts_channel_members/i.test(sql)) {
    sql = sql.replace(/^\s*INSERT\s+OR\s+REPLACE\s+INTO\s+/i, 'INSERT INTO ');
    if (!/ON\s+CONFLICT/i.test(sql)) {
      sql += ' ON CONFLICT (channel_key, user_id) DO UPDATE SET is_admin = EXCLUDED.is_admin, user_name = EXCLUDED.user_name, user_role = EXCLUDED.user_role, user_specialization = EXCLUDED.user_specialization, added_by_name = EXCLUDED.added_by_name';
    }
  }

  // Transform generic INSERT OR IGNORE INTO
  if (/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(sql)) {
    sql = sql.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
    if (!/ON\s+CONFLICT/i.test(sql)) {
      sql += ' ON CONFLICT DO NOTHING';
    }
  }

  // Convert positional ? parameters to $1, $2, ...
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

module.exports = db;
