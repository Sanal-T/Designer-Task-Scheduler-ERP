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
      delegated_by_id INTEGER,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_by_id) REFERENCES users (id) ON DELETE SET NULL,
      FOREIGN KEY (delegated_by_id) REFERENCES users (id) ON DELETE SET NULL
    )
  `);

  // Migrate task time tracking & deadline columns if upgrading existing DB
  db.run(`ALTER TABLE tasks ADD COLUMN first_started_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN completed_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN deadline_at DATETIME`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN total_active_seconds INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN timer_status TEXT DEFAULT 'idle'`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN assigned_by_id INTEGER`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN delegated_by_id INTEGER`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN last_heartbeat_at DATETIME`, () => {});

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
    'Work Discussion',
    'Workshop'
  ];

  db.get("SELECT COUNT(*) AS count FROM work_types", [], (err, row) => {
    if (err) return;
    if (!row || row.count === 0) {
      console.log('Seeding initial 32 work types...');
      const stmt = db.prepare("INSERT OR IGNORE INTO work_types (name) VALUES (?)");
      INITIAL_WORK_TYPES.forEach(t => stmt.run(t));
      stmt.finalize();
    } else {
      // Ensure Workshop is present in existing databases
      db.run("INSERT OR IGNORE INTO work_types (name) VALUES ('Workshop')");
    }
  });

  // ----------------------------------------------------
  // ACCOUNTS ERP TABLES & WORKFLOW INITIALIZATION
  // ----------------------------------------------------

  // 1. Accounts Purchases Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_no TEXT NOT NULL,
      vendor_name TEXT NOT NULL,
      vendor_phone TEXT,
      vendor_gst TEXT,
      category TEXT DEFAULT 'Raw Materials',
      description TEXT,
      amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      payment_status TEXT CHECK(payment_status IN ('paid', 'pending', 'partial')) DEFAULT 'pending',
      payment_mode TEXT DEFAULT 'Bank Transfer',
      bill_date TEXT,
      due_date TEXT,
      invoice_no TEXT,
      bill_file_url TEXT,
      notes TEXT,
      created_by_id INTEGER,
      created_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2. Accounts Work Confirmed Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_work_confirmed (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_name TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT,
      client_email TEXT,
      project_category TEXT DEFAULT 'Signage',
      confirmed_design_info TEXT,
      confirmed_quotation_no TEXT,
      quotation_amount REAL DEFAULT 0,
      advance_received REAL DEFAULT 0,
      balance_amount REAL DEFAULT 0,
      billing_status TEXT CHECK(billing_status IN ('advance_pending', 'advance_paid', 'partially_billed', 'fully_paid')) DEFAULT 'advance_pending',
      bills_info TEXT DEFAULT '[]',
      designer_assigned TEXT,
      production_status TEXT DEFAULT 'Confirmed / In Progress',
      notes TEXT,
      created_by_id INTEGER,
      created_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 2b. Accounts Work Confirmed Files / Attachments Table (Supports ANY format)
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_work_confirmed_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_id INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT 'other', -- 'design', 'quotation', 'bill', 'other'
      original_name TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_size INTEGER DEFAULT 0,
      mime_type TEXT,
      description TEXT,
      uploaded_by_id INTEGER,
      uploaded_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (work_id) REFERENCES accounts_work_confirmed(id) ON DELETE CASCADE
    )
  `);

  // 3. Accounts Communications Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_communications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'accounts_team',
      recipient_id INTEGER,
      recipient_name TEXT,
      message TEXT NOT NULL,
      priority TEXT CHECK(priority IN ('normal', 'urgent', 'important')) DEFAULT 'normal',
      attachment_info TEXT,
      is_read INTEGER DEFAULT 0,
      is_deleted INTEGER DEFAULT 0,
      deleted_by_name TEXT,
      deleted_at DATETIME,
      is_edited INTEGER DEFAULT 0,
      edited_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Auto-migrate new columns for accounts_communications if upgrading existing database
  db.run(`ALTER TABLE accounts_communications ADD COLUMN is_deleted INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE accounts_communications ADD COLUMN deleted_by_name TEXT`, () => {});
  db.run(`ALTER TABLE accounts_communications ADD COLUMN deleted_at DATETIME`, () => {});
  db.run(`ALTER TABLE accounts_communications ADD COLUMN is_edited INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE accounts_communications ADD COLUMN edited_at DATETIME`, () => {});

  // 3b. Accounts Channels Table (Dynamic Group Channels)
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT,
      scope TEXT DEFAULT 'Company Channel',
      icon TEXT DEFAULT 'Users',
      created_by_id INTEGER,
      created_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 3c. Accounts Channel Members Table (WhatsApp-style group participants)
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_channel_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_key TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT,
      user_specialization TEXT,
      is_admin INTEGER DEFAULT 0,
      added_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_key, user_id)
    )
  `);

  // 3d. Accounts Message Reads Table (WhatsApp-style read receipts & viewed time tracking)
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_message_reads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT,
      user_specialization TEXT,
      viewed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(message_id, user_id)
    )
  `);
  db.run(`CREATE INDEX IF NOT EXISTS idx_msg_reads_msg_id ON accounts_message_reads(message_id)`, () => {});

  // 4. Accounts Daily Tasks Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_daily_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      assigned_to_name TEXT,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT DEFAULT 'General Accounts',
      task_date TEXT NOT NULL,
      priority TEXT CHECK(priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
      status TEXT CHECK(status IN ('pending', 'in_progress', 'completed')) DEFAULT 'pending',
      timer_status TEXT CHECK(timer_status IN ('idle', 'running', 'paused', 'stopped')) DEFAULT 'idle',
      total_active_seconds INTEGER DEFAULT 0,
      time_logs TEXT DEFAULT '[]',
      completed_at DATETIME,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run(`ALTER TABLE accounts_daily_tasks ADD COLUMN assigned_by_id INTEGER`, () => {});
  db.run(`ALTER TABLE accounts_daily_tasks ADD COLUMN assigned_by_name TEXT`, () => {});
  db.run(`ALTER TABLE accounts_daily_tasks ADD COLUMN is_self_task INTEGER DEFAULT 0`, () => {});

  // 5. Accounts Quotations Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quotation_no TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT,
      project_title TEXT NOT NULL,
      department TEXT DEFAULT 'Signage',
      estimated_amount REAL DEFAULT 0,
      status TEXT CHECK(status IN ('draft', 'sent_to_client', 'approved', 'rejected', 'revision_requested')) DEFAULT 'draft',
      quotation_date TEXT,
      valid_until TEXT,
      prepared_by TEXT,
      scope_of_work TEXT,
      file_url TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Seed the 4 Accounts Profiles
  const ACCOUNTS_PROFILES = [
    { name: 'Bindhu Jose', role: 'accounts', specialization: 'Accountant', department: 'Accounts & Finance', email: 'bindhujose@interext.in', password: 'Staff@123' },
    { name: 'Sino', role: 'accounts', specialization: 'Accountant', department: 'Accounts & Finance', email: 'sino@interext.in', password: 'Staff@123' },
    { name: 'Sajitha Manoj', role: 'accounts', specialization: 'Accounts Manager', department: 'Accounts & Finance', email: 'sajithamanoj@interext.in', password: 'Staff@123' },
    { name: 'Rebeesh K S', role: 'accounts', specialization: 'Finance Manager', department: 'Accounts & Finance', email: 'rebeeshks@interext.in', password: 'Staff@123' }
  ];

  ACCOUNTS_PROFILES.forEach(profile => {
    db.get("SELECT id FROM users WHERE name = ?", [profile.name], (err, row) => {
      if (!err && !row) {
        console.log(`Seeding Accounts Profile: ${profile.name} (${profile.specialization})...`);
        db.run(
          "INSERT INTO users (name, role, specialization, department, email, password, status) VALUES (?, ?, ?, ?, ?, ?, 'active')",
          [profile.name, profile.role, profile.specialization, profile.department, profile.email, profile.password]
        );
      }
    });
  });

  // Seed initial starter records if accounts tables are fresh
  db.get("SELECT COUNT(*) AS count FROM accounts_purchases", [], (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Seeding initial starter Accounts ERP data...');
      const pStmt = db.prepare(`
        INSERT INTO accounts_purchases (purchase_no, vendor_name, vendor_phone, category, description, amount, paid_amount, payment_status, payment_mode, bill_date, invoice_no, created_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      pStmt.run('PO-2026-001', 'Kottayam Acrylic Distributors', '9847123456', 'Acrylic & Sheets', '3mm & 5mm Cast Acrylic Sheets (White & Transparent)', 42500, 42500, 'paid', 'Bank Transfer', '2026-10-08', 'INV-KA-8821', 'Bindhu Jose');
      pStmt.run('PO-2026-002', 'Apex LED & Power Modules', '9447556677', 'Electrical & LED', 'Samsung 1.2W LED Injection Modules & 12V 400W Power Supplies', 36000, 20000, 'partial', 'UPI', '2026-10-09', 'APEX-2026-409', 'Sino');
      pStmt.run('PO-2026-003', 'Metro Fasteners & Aluminum', '9846011223', 'Hardware & Fasteners', 'Aluminium channels, SS Studs, and heavy-duty anchor bolts', 18500, 0, 'pending', 'Cheque', '2026-10-10', 'MF-OCT-112', 'Rebeesh K S');
      pStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM accounts_work_confirmed", [], (err, row) => {
    if (!err && row && row.count === 0) {
      const wcStmt = db.prepare(`
        INSERT INTO accounts_work_confirmed (project_name, client_name, client_phone, project_category, confirmed_design_info, confirmed_quotation_no, quotation_amount, advance_received, balance_amount, billing_status, bills_info, designer_assigned, production_status, created_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      wcStmt.run(
        'Phoenix Multywood & Acrylic Sign',
        'Zahad Fizan',
        '9745123987',
        'Signage',
        '3D Multiwood CNC routed with acrylic raised lettering and warm LED backlit',
        'QT-2026-074',
        145000,
        75000,
        70000,
        'partially_billed',
        JSON.stringify([
          { invoice_no: 'INV-2026-101', date: '2026-10-09', type: 'Advance Bill', amount: 75000, status: 'Paid' }
        ]),
        'Akhil P Kumar',
        'Confirmed / Under Production',
        'Sajitha Manoj'
      );
      wcStmt.run(
        'Urbania Acrylic Facade Display',
        'Ashraf Sulus',
        '9847990011',
        'Signage',
        'Exterior UV printed acrylic fascia with high-lumen weatherproof modules',
        'QT-2026-081',
        88000,
        40000,
        48000,
        'partially_billed',
        JSON.stringify([
          { invoice_no: 'INV-2026-104', date: '2026-10-09', type: 'Advance Bill', amount: 40000, status: 'Paid' }
        ]),
        'Sineesh Sasi',
        'Confirmed / Under Fabrication',
        'Rebeesh K S'
      );
      wcStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM accounts_communications", [], (err, row) => {
    if (!err && row && row.count === 0) {
      const cStmt = db.prepare(`
        INSERT INTO accounts_communications (sender_id, sender_name, sender_role, channel, message, priority)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      cStmt.run(1, 'Sajitha Manoj', 'accounts', 'accounts_team', 'Welcome to the new Accounts ERP module. All purchase bills, confirmed work billing, and daily ledgers are active.', 'important');
      cStmt.run(1, 'Rebeesh K S', 'accounts', 'management', 'Finance and purchase ledger synchronization active. We are reviewing today’s vendor payment approvals with MD.', 'normal');
      cStmt.run(1, 'Bindhu Jose', 'accounts', 'front_office', 'Front office team, please ensure advance payment receipts for confirmed signage orders are logged here.', 'normal');
      cStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM accounts_quotations", [], (err, row) => {
    if (!err && row && row.count === 0) {
      const qStmt = db.prepare(`
        INSERT INTO accounts_quotations (quotation_no, client_name, client_phone, project_title, department, estimated_amount, status, quotation_date, prepared_by, scope_of_work)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      qStmt.run('QT-2026-089', 'Malabar Village Kolancheri', '9846123450', '3D Exterior Board & Pylon Sign', 'Signage', 115000, 'approved', '2026-10-08', 'Estimation Team', 'Main entrance illuminated sign & directional pylon board');
      qStmt.run('QT-2026-092', 'Elite Dental Clinic', '9447112233', 'Interior Reception Wall & Logo Branding', 'Interior & Exterior', 62000, 'sent_to_client', '2026-10-09', 'Estimation Team', 'Frosted glass films, brass finish 3D acrylic letters');
      qStmt.run('QT-2026-095', 'Greenfield Villas', '9847334455', 'Architectural Elevation 3D Detailing', 'Interior & Exterior', 95000, 'draft', '2026-10-10', 'Estimation Team', 'Complete 3D facade modeling & exterior lighting render');
      qStmt.finalize();
    }
  });

  // Seed default members for Accounts communication channels (WhatsApp-style group participants)
  db.get("SELECT COUNT(*) AS count FROM accounts_channel_members", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Accounts Channel Members for WhatsApp-style groups...');
      const cmStmt = db.prepare(`
        INSERT OR IGNORE INTO accounts_channel_members (channel_key, user_id, user_name, user_role, user_specialization, is_admin, added_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      // 1. Accounts Team Channel
      cmStmt.run('accounts_team', 32, 'Sajitha Manoj', 'accounts', 'Accounts Manager', 1, 'System');
      cmStmt.run('accounts_team', 30, 'Rebeesh K S', 'accounts', 'Finance Manager', 1, 'System');
      cmStmt.run('accounts_team', 31, 'Bindhu Jose', 'accounts', 'Accountant', 0, 'System');
      cmStmt.run('accounts_team', 29, 'Sino', 'accounts', 'Accountant', 0, 'System');

      // 2. Management & Director Channel
      cmStmt.run('management', 19, 'Manoj P M', 'director', 'Managing Director', 1, 'System');
      cmStmt.run('management', 32, 'Sajitha Manoj', 'accounts', 'Accounts Manager', 1, 'System');
      cmStmt.run('management', 30, 'Rebeesh K S', 'accounts', 'Finance Manager', 1, 'System');
      cmStmt.run('management', 21, 'Pratheesh K S', 'management', 'Project Manager', 0, 'System');
      cmStmt.run('management', 28, 'Shyam Murali', 'management', 'Material Cost Manager', 0, 'System');

      // 3. Front Office & Staff Channel
      cmStmt.run('front_office', 1, 'Anusree Subramanian', 'manager', 'HR & Front Office Manager', 1, 'System');
      cmStmt.run('front_office', 16, 'Sreelakshmi R', 'manager', 'Front Office Manager 1', 0, 'System');
      cmStmt.run('front_office', 17, 'Neethu Shaiju', 'manager', 'Front Office Manager 2', 0, 'System');
      cmStmt.run('front_office', 32, 'Sajitha Manoj', 'accounts', 'Accounts Manager', 1, 'System');
      cmStmt.run('front_office', 31, 'Bindhu Jose', 'accounts', 'Accountant', 0, 'System');
      cmStmt.run('front_office', 29, 'Sino', 'accounts', 'Accountant', 0, 'System');

      cmStmt.finalize();
    }
  });

  // Seed default Accounts communication channels
  db.get("SELECT COUNT(*) AS count FROM accounts_channels", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Accounts Channels...');
      const chStmt = db.prepare(`
        INSERT OR IGNORE INTO accounts_channels (key, name, short_name, description, scope, icon)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      chStmt.run(
        'accounts_team',
        'Accounts Department Channel',
        'Accounts Team',
        'Internal team dispatch, daily accounting logs, cashbook reconciliation, and purchase reviews.',
        'Accounts & Finance Internal',
        'Users'
      );
      chStmt.run(
        'management',
        'Management & Accounts Channel',
        'Management & Director',
        'Executive channel with Managing Director and Operations Management for major budget and payment authorizations.',
        'Executive & Strategic Oversight',
        'Building2'
      );
      chStmt.run(
        'front_office',
        'Front Office & Billing Coordination',
        'Front Office & Staff',
        'Coordination channel with front office desk for token receipts, confirmed work advance collection, and dispatch clearance.',
        'Front Office Operations',
        'Phone'
      );
      chStmt.finalize();
    }

    // Ensure Managing Director and Developer are ALWAYS in ALL accounts channels with is_admin = 1
    db.all("SELECT id, name, role, specialization FROM users WHERE role IN ('director', 'developer')", [], (errExec, execUsers) => {
      if (!errExec && execUsers && execUsers.length > 0) {
        db.all("SELECT key FROM accounts_channels", [], (errCh, chRows) => {
          if (!errCh && chRows && chRows.length > 0) {
            const insertStmt = db.prepare(`
              INSERT OR REPLACE INTO accounts_channel_members (
                channel_key, user_id, user_name, user_role, user_specialization, is_admin, added_by_name
              ) VALUES (?, ?, ?, ?, ?, 1, 'System')
            `);
            chRows.forEach(ch => {
              execUsers.forEach(u => {
                insertStmt.run(ch.key, u.id, u.name, u.role, u.specialization || u.role);
              });
            });
            insertStmt.finalize();
          }
        });
      }
    });
  });
});

module.exports = db;
