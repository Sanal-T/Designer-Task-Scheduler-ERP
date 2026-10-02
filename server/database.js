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
      role TEXT NOT NULL DEFAULT 'designer',
      specialization TEXT DEFAULT 'Graphic Designer',
      email TEXT,
      phone TEXT,
      password TEXT DEFAULT 'Staff@123',
      status TEXT CHECK(status IN ('active', 'inactive', 'on_leave')) DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`ALTER TABLE users ADD COLUMN specialization TEXT DEFAULT 'Signage Designer'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN department TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN email TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN phone TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN password TEXT DEFAULT 'Staff@123'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN last_login_ip TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN last_login_at DATETIME`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN last_active_at DATETIME`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN last_device TEXT`, () => {});

  // Automatic Migration for users table to support 'director' role if legacy CHECK constraint exists
  db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'", (err, row) => {
    const performSeeding = () => {
      // Seed ONLY if table is completely empty (0 accounts)
      db.get("SELECT COUNT(*) AS count FROM users", [], (err, row) => {
        if (err) return;
        if (row.count === 0) {
          console.log('Seeding initial default accounts...');
          const stmt = db.prepare("INSERT INTO users (name, role, specialization, email, password, status) VALUES (?, ?, ?, ?, ?, ?)");
          stmt.run("Managing Director", "director", "Managing Director / Executive", "md@company.com", "MD@123", "active");
          stmt.run("Front Office Manager 1", "manager", "Front Office Manager 1", "manager1@company.com", "Manager@123", "active");
          stmt.run("Front Office Manager 2", "manager", "Front Office Manager 2", "manager2@company.com", "Manager@123", "active");
          stmt.run("HR & Front Office Manager", "manager", "HR & Front Office Manager", "hr@company.com", "HR@123", "active");
          stmt.run("M S Arjun", "developer", "Developer", "arjunmstdpa@gmail.com", "Arjun@123", "active");
          stmt.finalize();
        }
      });

      // Ensure default Managing Director account exists if not present
      db.get("SELECT COUNT(*) AS count FROM users WHERE role = 'director'", [], (err, row) => {
        if (err) return;
        if (!row || row.count === 0) {
          console.log('Seeding default Managing Director account...');
          db.run("INSERT INTO users (name, role, specialization, email, password, status) VALUES (?, ?, ?, ?, ?, ?)", [
            "Managing Director", "director", "Managing Director / Executive", "md@company.com", "MD@123", "active"
          ], (insertErr) => {
            if (insertErr) console.error("Error seeding Managing Director account:", insertErr.message);
            else console.log("Managing Director account successfully created.");
          });
        }
      });
    };

    if (row && row.sql && row.sql.includes("role IN (")) {
      console.log("Migrating users table schema to support 'director' role...");
      db.serialize(() => {
        db.run("CREATE TABLE users_temp AS SELECT * FROM users");
        db.run("DROP TABLE users");
        db.run(`
          CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'designer',
            specialization TEXT DEFAULT 'Graphic Designer',
            email TEXT,
            phone TEXT,
            password TEXT DEFAULT 'Staff@123',
            status TEXT DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);
        db.run("INSERT INTO users (id, name, role, specialization, email, phone, password, status, created_at) SELECT id, name, role, specialization, email, phone, password, status, created_at FROM users_temp");
        db.run("DROP TABLE users_temp", () => {
          performSeeding();
        });
      });
    } else {
      performSeeding();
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
      first_started_at DATETIME,
      completed_at DATETIME,
      deadline_at DATETIME,
      total_active_seconds INTEGER DEFAULT 0,
      timer_status TEXT CHECK(timer_status IN ('idle', 'running', 'paused', 'stopped')) DEFAULT 'idle',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      assigned_by_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_by_id) REFERENCES users (id) ON DELETE SET NULL
    )
  `);

  // Migrate task time tracking & deadline columns if upgrading existing DB
  db.run(`ALTER TABLE tasks ADD COLUMN first_started_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN completed_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN deadline_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN total_active_seconds INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN timer_status TEXT DEFAULT 'idle'`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN assigned_by_id INTEGER`, () => {});

  // Task Work Session Time Logs Table
  db.run(`
    CREATE TABLE IF NOT EXISTS task_time_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      start_time DATETIME NOT NULL,
      end_time DATETIME,
      duration_seconds INTEGER DEFAULT 0,
      activity_type TEXT DEFAULT 'Design Work',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  // Migrate missing columns if upgrading existing db
  db.run(`ALTER TABLE task_time_logs ADD COLUMN activity_type TEXT DEFAULT 'Design Work'`, () => {});
  db.run(`ALTER TABLE task_time_logs ADD COLUMN notes TEXT`, () => {});

  // Task Work Transfers & Peer Delegation Audit Table
  db.run(`
    CREATE TABLE IF NOT EXISTS task_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      from_user_id INTEGER NOT NULL,
      to_user_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT CHECK(status IN ('pending', 'accepted', 'declined', 'cancelled')) DEFAULT 'pending',
      response_note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE,
      FOREIGN KEY (from_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (to_user_id) REFERENCES users (id) ON DELETE CASCADE
    )
  `);

  // Migrate approved_by_id column if upgrading existing DB
  db.run(`ALTER TABLE task_transfers ADD COLUMN approved_by_id INTEGER`, () => {});

  // Security Login & IP Audit Logs Table
  db.run(`
    CREATE TABLE IF NOT EXISTS login_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      role TEXT,
      ip_address TEXT NOT NULL,
      user_agent TEXT,
      device_info TEXT,
      status TEXT CHECK(status IN ('success', 'failed')) DEFAULT 'success',
      failure_reason TEXT,
      logged_in_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_login_logs_time ON login_logs (logged_in_at DESC)`, () => {});
  db.run(`CREATE INDEX IF NOT EXISTS idx_login_logs_user ON login_logs (user_name)`, () => {});

  // Work Types Table
  db.run(`
    CREATE TABLE IF NOT EXISTS work_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const INITIAL_WORK_TYPES = [
    '2D Checking',
    '2D Drawing',
    '2D Elevation',
    '2D Floor Plan',
    '2D Roof Elevation',
    '2D Roof Plan',
    '3D Correction',
    '3D Design',
    '3D Learning',
    '3D Modeling',
    'Carpentry Area',
    'Client Call',
    'Client Meeting',
    'Client Tele communication',
    'CNC Drawing',
    'Design Proposal',
    'Electrical drawing',
    'Excel Typing',
    'Material Calculation',
    'New Site',
    'Photoshop',
    'Production',
    'Purchase',
    'Purchase Listing',
    'Quotation',
    'Sales Executive Meeting',
    'Scheduling Work',
    'Site Visit',
    'Structure Drawing',
    'Video Editing',
    'Work Discussion'
  ];

  db.get("SELECT COUNT(*) AS count FROM work_types", [], (err, row) => {
    if (err) return;
    if (!row || row.count === 0) {
      console.log('Seeding initial 31 work types...');
      const stmt = db.prepare("INSERT OR IGNORE INTO work_types (name) VALUES (?)");
      INITIAL_WORK_TYPES.forEach(t => stmt.run(t));
      stmt.finalize();
    }
  });
});

module.exports = db;
