const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database at', dbPath);
  }
});

// Initialize database schema (Preserve user edits permanently!)
db.serialize(() => {
  // Users Table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT CHECK(role IN ('manager', 'designer', 'developer')) NOT NULL DEFAULT 'designer',
      specialization TEXT DEFAULT 'Graphic Designer',
      email TEXT,
      phone TEXT,
      password TEXT DEFAULT '1234',
      status TEXT CHECK(status IN ('active', 'inactive', 'on_leave')) DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migrate missing columns if upgrading existing db
  db.run(`ALTER TABLE users ADD COLUMN specialization TEXT DEFAULT 'Graphic Designer'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN email TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN phone TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN password TEXT DEFAULT '1234'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'`, () => {});

  // Seed ONLY if table is completely empty (0 accounts)
  db.get("SELECT COUNT(*) AS count FROM users", [], (err, row) => {
    if (err) return;
    if (row.count === 0) {
      console.log('Seeding initial default accounts...');
      const stmt = db.prepare("INSERT INTO users (name, role, specialization, email, password, status) VALUES (?, ?, ?, ?, ?, ?)");
      stmt.run("Front Office Manager 1", "manager", "Front Office Manager 1", "manager1@company.com", "admin123", "active");
      stmt.run("Front Office Manager 2", "manager", "Front Office Manager 2", "manager2@company.com", "admin123", "active");
      stmt.run("HR & Front Office Manager", "manager", "HR & Front Office Manager", "hr@company.com", "admin123", "active");
      stmt.run("M S Arjun", "developer", "Developer", "developer@company.com", "admin123", "active");
      stmt.finalize();
    }
  });

  // Tasks Table
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      priority TEXT CHECK(priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
      task_date TEXT NOT NULL, -- YYYY-MM-DD format
      status TEXT CHECK(status IN ('pending', 'completed', 'incomplete')) DEFAULT 'pending',
      reason TEXT,
      is_midday INTEGER DEFAULT 0, -- 1 if added during working day
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);
});

module.exports = db;
