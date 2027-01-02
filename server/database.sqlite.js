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
  db.run(`ALTER TABLE tasks ADD COLUMN rework_count INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN material_estimation_status TEXT`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN production_details_status TEXT`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN print_outsourcing_status TEXT`, () => {});
  db.run(`ALTER TABLE tasks ADD COLUMN print_collection_date TEXT`, () => {});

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
      purchase_destination TEXT,
      site_name TEXT,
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

  db.run("ALTER TABLE accounts_work_confirmed ADD COLUMN job_card_no TEXT", () => {});
  db.run("ALTER TABLE accounts_work_confirmed ADD COLUMN job_card_date TEXT", () => {});
  db.run("ALTER TABLE accounts_work_confirmed ADD COLUMN job_card_notes TEXT", () => {});
  db.run("ALTER TABLE accounts_purchases ADD COLUMN payment_history TEXT DEFAULT '[]'", () => {});
  db.run("ALTER TABLE accounts_purchases ADD COLUMN purchase_destination TEXT", () => {});
  db.run("ALTER TABLE accounts_purchases ADD COLUMN site_name TEXT", () => {});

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
  db.run(`ALTER TABLE accounts_daily_tasks ADD COLUMN deadline_at TEXT`, () => {});
  db.run(`ALTER TABLE accounts_daily_tasks ADD COLUMN is_midday INTEGER DEFAULT 0`, () => {});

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

  // 6. Accounts Department Compliance & Billing Calendar Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      event_category TEXT DEFAULT 'statutory_tax',
      event_date TEXT NOT NULL,
      due_time TEXT DEFAULT '17:00',
      amount REAL DEFAULT 0,
      fine_risk TEXT,
      is_critical INTEGER DEFAULT 1,
      status TEXT CHECK(status IN ('pending', 'completed', 'paid', 'cancelled')) DEFAULT 'pending',
      recurrence TEXT DEFAULT 'none',
      reminder_days INTEGER DEFAULT 3,
      google_event_id TEXT,
      created_by_name TEXT,
      paid_at DATETIME,
      paid_ref TEXT,
      whatsapp_sent_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 7. Accounts Calendar & Google Calendar Integration Settings
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_calendar_settings (
      id INTEGER PRIMARY KEY,
      google_calendar_url TEXT DEFAULT '',
      developer_whatsapp TEXT DEFAULT '',
      auto_remind_whatsapp INTEGER DEFAULT 1,
      whatsapp_api_key TEXT DEFAULT '',
      whatsapp_gateway_url TEXT DEFAULT '',
      whatsapp_provider TEXT DEFAULT 'callmebot',
      auto_remind_time TEXT DEFAULT '09:00',
      reminder_days_before INTEGER DEFAULT 3,
      last_auto_reminder_run DATETIME,
      last_synced_at DATETIME,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ensure any newly added columns exist in existing SQLite databases
  const settingsCols = [
    { name: 'whatsapp_api_key', type: "TEXT DEFAULT ''" },
    { name: 'whatsapp_gateway_url', type: "TEXT DEFAULT ''" },
    { name: 'whatsapp_provider', type: "TEXT DEFAULT 'callmebot'" },
    { name: 'auto_remind_time', type: "TEXT DEFAULT '09:00'" },
    { name: 'reminder_days_before', type: "INTEGER DEFAULT 3" },
    { name: 'last_auto_reminder_run', type: "DATETIME" }
  ];
  settingsCols.forEach(col => {
    db.run(`ALTER TABLE accounts_calendar_settings ADD COLUMN ${col.name} ${col.type}`, () => {});
  });

  // Automated WhatsApp Reminders Audit Log Table
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts_calendar_reminders_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER,
      phone TEXT,
      recipient_name TEXT,
      reminder_type TEXT,
      message TEXT,
      status TEXT,
      gateway_response TEXT,
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    INSERT OR IGNORE INTO accounts_calendar_settings (id, google_calendar_url, developer_whatsapp, auto_remind_whatsapp)
    VALUES (1, '', '', 1)
  `, () => {});

  // Seed the 4 Accounts Profiles
  const ACCOUNTS_PROFILES = [
    { name: 'Bindhu Jose', role: 'accounts', specialization: 'Accountant', department: 'Accounts & Finance', email: 'bindhujose@interext.in', password: 'Staff@123' },
    { name: 'Sino V K', role: 'accounts', specialization: 'Accountant', department: 'Accounts & Finance', email: 'sino@interext.in', password: 'Staff@123' },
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
      pStmt.run('PO-2026-002', 'Apex LED & Power Modules', '9447556677', 'Electrical & LED', 'Samsung 1.2W LED Injection Modules & 12V 400W Power Supplies', 36000, 20000, 'partial', 'UPI', '2026-10-09', 'APEX-2026-409', 'Sino V K');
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
      cmStmt.run('accounts_team', 29, 'Sino V K', 'accounts', 'Accountant', 0, 'System');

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
      cmStmt.run('front_office', 29, 'Sino V K', 'accounts', 'Accountant', 0, 'System');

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
        db.all("SELECT key FROM accounts_channels WHERE key IN ('accounts_team', 'management', 'front_office')", [], (errCh, chRows) => {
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

  // ----------------------------------------------------
  // MATERIAL SOURCING & FLEET LOGISTICS TABLES
  // (Managed by Ajeesh Vijayan - Material Sourcing Manager)
  // ----------------------------------------------------

  // Ensure Ajeesh Vijayan profile exists
  db.get("SELECT id FROM users WHERE name LIKE '%Ajeesh Vijayan%'", [], (err, row) => {
    if (!err && !row) {
      console.log('Seeding Ajeesh Vijayan (Material Sourcing Manager)...');
      db.run(
        `INSERT INTO users (name, role, specialization, email, phone, password, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          'Ajeesh Vijayan',
          'management',
          'Material Sourcing Manager',
          'ajeesh@interext.in',
          '9847123456',
          'Ajeesh@123',
          'active'
        ],
        (insertErr) => {
          if (insertErr) {
            console.error('Error creating Ajeesh Vijayan profile:', insertErr.message);
          } else {
            console.log('Ajeesh Vijayan profile created successfully.');
          }
        }
      );
    }
  });

  // 1. Company Drivers Roster Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      license_no TEXT,
      license_expiry TEXT,
      license_validities TEXT,
      status TEXT CHECK(status IN ('available', 'on_trip', 'off_duty', 'on_leave')) DEFAULT 'available',
      emergency_contact TEXT,
      emergency_contact_relation TEXT,
      blood_group TEXT,
      experience_years INTEGER DEFAULT 5,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`ALTER TABLE sourcing_drivers ADD COLUMN emergency_contact_relation TEXT`, () => {
    // Migrate existing emergency_contact containing "(Relation)" to standalone emergency_contact_relation
    db.all(`SELECT id, emergency_contact, emergency_contact_relation FROM sourcing_drivers`, [], (err, rows) => {
      if (!err && rows) {
        rows.forEach(r => {
          if (r.emergency_contact && !r.emergency_contact_relation) {
            const match = r.emergency_contact.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
            if (match && match[2]) {
              const cleanPhone = match[1].trim();
              const rel = match[2].trim();
              db.run(
                `UPDATE sourcing_drivers SET emergency_contact = ?, emergency_contact_relation = ? WHERE id = ?`,
                [cleanPhone, rel, r.id]
              );
            }
          }
        });
      }
    });
  });

  db.run(`ALTER TABLE sourcing_drivers ADD COLUMN license_validities TEXT`, () => {
    // Initialize license_validities for existing drivers from license_expiry if not yet set
    db.all(`SELECT id, license_expiry, license_validities FROM sourcing_drivers`, [], (err, rows) => {
      if (!err && rows) {
        rows.forEach(r => {
          if (r.license_expiry && !r.license_validities) {
            const defaultValidities = JSON.stringify([
              { category: 'Transport (TR)', expiry_date: r.license_expiry }
            ]);
            db.run(`UPDATE sourcing_drivers SET license_validities = ? WHERE id = ?`, [defaultValidities, r.id]);
          }
        });
      }
    });
  });

  // 2. Company Vehicle Fleet Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      reg_no TEXT UNIQUE NOT NULL,
      type TEXT DEFAULT 'Pickup Truck',
      fuel_type TEXT DEFAULT 'Diesel',
      status TEXT CHECK(status IN ('available', 'on_trip', 'maintenance', 'inactive')) DEFAULT 'available',
      service_status TEXT DEFAULT 'Good Condition',
      current_odometer INTEGER DEFAULT 0,
      insurance_expiry TEXT,
      fitness_expiry TEXT,
      pollution_expiry TEXT,
      assigned_driver_id INTEGER,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migrations for enhanced vehicle compliance, fuel tracking & mileage
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN insurance_policy_no TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN insurance_provider TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN pollution_cert_no TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN fitness_cert_no TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN road_tax_expiry TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN road_tax_no TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN rc_expiry TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN rc_number TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN permit_expiry TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN permit_no TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN next_service_odometer INTEGER`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN next_service_date TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN avg_mileage REAL DEFAULT 0`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN total_fuel_cost REAL DEFAULT 0`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN total_fuel_liters REAL DEFAULT 0`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN model_3d_url TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_vehicles ADD COLUMN color TEXT DEFAULT 'black'`, () => {});

  // Odometer & KM Logs Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_vehicle_odometer_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      log_date TEXT NOT NULL,
      reading INTEGER NOT NULL,
      km_added INTEGER DEFAULT 0,
      logged_by TEXT,
      purpose TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES sourcing_vehicles(id) ON DELETE CASCADE
    )
  `);

  // Fuel Logs & Efficiency Mileage Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_vehicle_fuel_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      fuel_date TEXT NOT NULL,
      odometer_reading INTEGER NOT NULL,
      liters REAL NOT NULL,
      total_amount REAL NOT NULL,
      price_per_liter REAL,
      is_full_tank INTEGER DEFAULT 1,
      station_name TEXT,
      payment_mode TEXT DEFAULT 'Company Card',
      km_since_last_fuel INTEGER DEFAULT 0,
      mileage_km_per_liter REAL DEFAULT 0,
      cost_per_km REAL DEFAULT 0,
      logged_by TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES sourcing_vehicles(id) ON DELETE CASCADE
    )
  `);

  // Daily Fuel Rates Table (Rates change daily for Petrol, Diesel, EV, etc.)
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_fuel_rates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fuel_type TEXT UNIQUE NOT NULL,
      rate REAL NOT NULL,
      unit TEXT DEFAULT 'L',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_by TEXT DEFAULT 'System'
    )
  `, (err) => {
    if (!err) {
      const defaultRates = [
        ['Petrol', 115.34, 'L'],
        ['Diesel', 104.06, 'L'],
        ['Premium Petrol', 122.80, 'L'],
        ['Premium Diesel', 107.50, 'L'],
        ['EV', 15.00, 'kWh'],
        ['CNG', 102.50, 'kg'],
        ['LPG', 68.50, 'L']
      ];
      defaultRates.forEach(([type, rate, unit]) => {
        db.run(
          `INSERT OR IGNORE INTO sourcing_fuel_rates (fuel_type, rate, unit) VALUES (?, ?, ?)`,
          [type, rate, unit]
        );
      });
    }
  });

  // 3. Driver Allocation & Trip Logistics Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_driver_allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      allocation_no TEXT UNIQUE NOT NULL,
      driver_id INTEGER,
      driver_name TEXT NOT NULL,
      driver_phone TEXT,
      vehicle_id INTEGER,
      vehicle_name TEXT NOT NULL,
      vehicle_reg_no TEXT NOT NULL,
      purpose TEXT NOT NULL,
      pickup_location TEXT,
      drop_location TEXT,
      trip_date TEXT NOT NULL,
      start_time TEXT,
      expected_return TEXT,
      status TEXT CHECK(status IN ('scheduled', 'on_trip', 'completed', 'cancelled')) DEFAULT 'scheduled',
      notes TEXT,
      allocated_by_name TEXT DEFAULT 'Ajeesh Vijayan',
      client_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (driver_id) REFERENCES sourcing_drivers(id) ON DELETE SET NULL,
      FOREIGN KEY (vehicle_id) REFERENCES sourcing_vehicles(id) ON DELETE SET NULL
    )
  `);

  db.run(`ALTER TABLE sourcing_driver_allocations ADD COLUMN client_name TEXT`, () => {});
  db.run(`ALTER TABLE sourcing_driver_allocations ADD COLUMN whatsapp_status TEXT DEFAULT 'pending'`, () => {});
  db.run(`ALTER TABLE sourcing_driver_allocations ADD COLUMN whatsapp_sent_at DATETIME`, () => {});
  db.run(`ALTER TABLE sourcing_driver_allocations ADD COLUMN supervised_by_name TEXT`, () => {});

  db.run(`ALTER TABLE sourcing_drivers ADD COLUMN user_id INTEGER`, () => {
    db.run("UPDATE sourcing_drivers SET user_id = 59 WHERE name LIKE '%Rahul%'");
    db.run("UPDATE sourcing_drivers SET user_id = 63 WHERE name LIKE '%Mahin%'");
    db.run("UPDATE sourcing_drivers SET user_id = 41 WHERE name LIKE '%Ashik%'");
    db.run("UPDATE sourcing_drivers SET user_id = 77 WHERE name LIKE '%Stephin%'");
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_trip_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      allocation_id INTEGER NOT NULL,
      driver_id INTEGER,
      user_id INTEGER,
      channel TEXT NOT NULL,
      recipient TEXT,
      title TEXT,
      message TEXT,
      whatsapp_url TEXT,
      status TEXT DEFAULT 'sent',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (allocation_id) REFERENCES sourcing_driver_allocations(id) ON DELETE CASCADE
    )
  `);

  // 4. Sourcing Purchase Orders Table
  db.run(`
    CREATE TABLE IF NOT EXISTS sourcing_purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      po_no TEXT UNIQUE NOT NULL,
      vendor_name TEXT NOT NULL,
      vendor_phone TEXT,
      vendor_address TEXT,
      category TEXT DEFAULT 'Raw Materials',
      items_summary TEXT NOT NULL,
      estimated_amount REAL DEFAULT 0,
      order_date TEXT NOT NULL,
      expected_delivery TEXT,
      status TEXT CHECK(status IN ('draft', 'placed', 'in_transit', 'received', 'cancelled')) DEFAULT 'placed',
      payment_terms TEXT DEFAULT 'Credit 30 Days',
      notes TEXT,
      created_by_name TEXT DEFAULT 'Ajeesh Vijayan',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Seed default Drivers, Vehicles, Purchase Orders, and Allocations if empty
  db.get("SELECT COUNT(*) AS count FROM sourcing_drivers", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Drivers roster...');
      const dStmt = db.prepare(`
        INSERT INTO sourcing_drivers (name, phone, license_no, license_expiry, status, emergency_contact, blood_group, experience_years, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      dStmt.run('Suresh Kumar', '9847112244', 'KL-07-2015-0045120', '2028-06-15', 'available', '9847990011 (Wife)', 'O+ve', 8, 'Senior company driver, expert in inter-district raw material transport.');
      dStmt.run('Manoj K P', '9447336688', 'KL-07-2018-0098431', '2029-11-20', 'on_trip', '9447225588 (Brother)', 'B+ve', 5, 'Assigned to site delivery and heavy board materials dispatch.');
      dStmt.run('Rajesh V', '9745224466', 'KL-07-2020-0012984', '2030-04-10', 'available', '9745001122 (Father)', 'A+ve', 4, 'Local vendor pickup & hardware sourcing specialist.');
      dStmt.run('Biju Mathew', '9846558811', 'KL-07-2014-0067341', '2027-09-05', 'off_duty', '9846332211 (Wife)', 'AB+ve', 10, 'Night shift & emergency site delivery driver.');
      dStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM sourcing_vehicles", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Vehicles fleet...');
      const vStmt = db.prepare(`
        INSERT INTO sourcing_vehicles (name, reg_no, type, fuel_type, status, service_status, current_odometer, insurance_expiry, fitness_expiry, pollution_expiry, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      vStmt.run('Tata Ace Gold Diesel', 'KL-07-CD-4521', 'Pickup Truck', 'Diesel', 'available', 'Good Condition', 48250, '2027-04-20', '2028-04-15', '2026-12-10', 'Primary pickup truck for acrylic sheets, ACP panels, and profile extrusions.');
      vStmt.run('Mahindra Bolero Maxi Truck', 'KL-07-BW-8910', 'Pickup Truck', 'Diesel', 'on_trip', 'Good Condition', 73400, '2027-08-14', '2028-08-10', '2027-01-25', 'Heavy structural steel, iron pipes, and large signage board delivery vehicle.');
      vStmt.run('Ashok Leyland Dost+', 'KL-07-EF-1234', 'Van / Lorry', 'Diesel', 'available', 'Good Condition', 31200, '2027-11-05', '2029-01-18', '2027-03-30', 'Covered container body for delicate interior woodwork and CNC carved components.');
      vStmt.run('Honda Activa 6G', 'KL-07-DG-9022', 'Two Wheeler', 'Petrol', 'available', 'Good Condition', 14500, '2028-02-18', '2035-02-10', '2027-05-12', 'Express small hardware, adhesives, and electrical spares pickup.');
      vStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM sourcing_purchase_orders", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Purchase Orders...');
      const poStmt = db.prepare(`
        INSERT INTO sourcing_purchase_orders (po_no, vendor_name, vendor_phone, vendor_address, category, items_summary, estimated_amount, order_date, expected_delivery, status, payment_terms, notes, created_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      poStmt.run(
        'PO-2026-041',
        'Polytech Acrylics & Sheets',
        '9846221100',
        'Broadway, Ernakulam',
        'Acrylic & ACP Sheets',
        'Cast Acrylic 3mm White (25 sheets), 5mm Clear (10 sheets), 3mm Golden Mirror (8 sheets)',
        64500,
        '2026-10-17',
        '2026-10-20',
        'in_transit',
        'Credit 30 Days',
        'Urgent requirement for Malabar Village 3D signage fabrication.',
        'Ajeesh Vijayan'
      );
      poStmt.run(
        'PO-2026-042',
        'Apex Aluminium & Glass Extrusions',
        '9745889922',
        'Kaloor, Kochi',
        'Raw Materials',
        'Heavy Duty Box Section 50x25mm (40 lengths), Profile channel 30mm (25 lengths)',
        42800,
        '2026-10-18',
        '2026-10-21',
        'placed',
        'Credit 15 Days',
        'Structural frames for exterior pylon and architectural elevation work.',
        'Ajeesh Vijayan'
      );
      poStmt.run(
        'PO-2026-043',
        'Lumimax Opto Electronics',
        '9447113355',
        'Palarivattom, Kochi',
        'LED & Electricals',
        'Samsung 2835 Warm White IP67 LED Modules (1500 pcs), 12V 33A Slim Power Supply (12 pcs)',
        53200,
        '2026-10-18',
        '2026-10-22',
        'placed',
        'Immediate Bank Transfer',
        'Backlit lighting for ongoing signage showroom display.',
        'Ajeesh Vijayan'
      );
      poStmt.finalize();
    }
  });

  db.get("SELECT COUNT(*) AS count FROM sourcing_driver_allocations", [], (err, row) => {
    if (!err && (!row || row.count === 0)) {
      console.log('Seeding initial Driver Allocations...');
      const alStmt = db.prepare(`
        INSERT INTO sourcing_driver_allocations (allocation_no, driver_id, driver_name, driver_phone, vehicle_id, vehicle_name, vehicle_reg_no, purpose, pickup_location, drop_location, trip_date, start_time, expected_return, status, notes, allocated_by_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      alStmt.run(
        'TRIP-2026-015',
        2,
        'Manoj K P',
        '9447336688',
        2,
        'Mahindra Bolero Maxi Truck',
        'KL-07-BW-8910',
        'Signage Board and Structural Steel Dispatch to Malabar Village Site',
        'Inter Ext Pvt. Ltd. Office, Thodupuzha',
        'Malabar Village, Kolancheri Site',
        '2026-10-19',
        '09:30 AM',
        '04:30 PM',
        'on_trip',
        'Carry dispatch delivery challan copy and installation accessories.',
        'Ajeesh Vijayan'
      );
      alStmt.run(
        'TRIP-2026-016',
        1,
        'Suresh Kumar',
        '9847112244',
        1,
        'Tata Ace Gold Diesel',
        'KL-07-CD-4521',
        'Acrylic and ACP Material Pickup from Polytech Broadway',
        'Polytech Acrylics, Broadway, Ernakulam',
        'Inter Ext Pvt. Ltd. Office, Thodupuzha',
        '2026-10-20',
        '10:00 AM',
        '02:00 PM',
        'scheduled',
        'Collect PO-2026-041 materials and original tax invoice.',
        'Ajeesh Vijayan'
      );
      alStmt.finalize();
    }
  });

  // 5. Employee Work Reports Table
  db.run(`
    CREATE TABLE IF NOT EXISTS employee_work_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      allocated_by_id INTEGER,
      allocated_by_name TEXT,
      title TEXT NOT NULL,
      description TEXT,
      department TEXT,
      category TEXT DEFAULT 'daily_work',
      priority TEXT DEFAULT 'medium',
      target_date DATE,
      shift TEXT DEFAULT 'Day Shift',
      status TEXT DEFAULT 'pending',
      progress_percent INTEGER DEFAULT 0,
      report_summary TEXT,
      report_details TEXT,
      report_submission_time DATETIME,
      hours_spent REAL DEFAULT 0,
      materials_used TEXT,
      obstacles_remarks TEXT,
      report_status TEXT,
      current_reporting_stage INTEGER DEFAULT 1,
      current_reviewer_id INTEGER,
      current_reviewer_name TEXT,
      reporting_flow_data TEXT,
      review_notes TEXT,
      reviewed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`ALTER TABLE employee_work_reports ADD COLUMN selected_recipients TEXT`, () => {});

  // Ensure all 72 company employees exist in users table
  const COMPANY_72_EMPLOYEES = [
    { sl: 1, name: "Abhishek Shaji", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 2, name: "AJEESH VIJAYAN", designation: "Purchase Manager", dept: "Executive Management", role: "management" },
    { sl: 3, name: "Ajith Ravi", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 4, name: "Ajith Reghunath", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 5, name: "Akash Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 6, name: "Akhil AK", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 7, name: "AKHIL P KUMAR", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 8, name: "Anandhu Raj", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 9, name: "ANANDHU SUNIL", designation: "CNC Operator", dept: "CNC & Machine Operations", role: "employee" },
    { sl: 10, name: "Aneesh Ahammed", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 11, name: "Anil Rana", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 12, name: "Anishkumar M K", designation: "General Manager", dept: "Executive Management", role: "management" },
    { sl: 13, name: "Arun George", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 14, name: "Arun P Madhu", designation: "Staff", dept: "Operations", role: "employee" },
    { sl: 15, name: "Ashik", designation: "Driver", dept: "Fleet & Logistics", role: "employee" },
    { sl: 16, name: "Bimal Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 17, name: "BINDHU JOSE", designation: "Accountant", dept: "Accounts & Finance", role: "accounts" },
    { sl: 18, name: "Binu Ajith", designation: "House Keeping", dept: "Facility & Maintenance", role: "employee" },
    { sl: 19, name: "Deepthy K C", designation: "Interior Designer", dept: "Interior & Exterior", role: "designer" },
    { sl: 20, name: "Devadas E K", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 21, name: "Faiyaj Ansari", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 22, name: "Fardeen", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 23, name: "GEORGE THOMAS", designation: "Senior Designer", dept: "Interior & Exterior", role: "designer" },
    { sl: 24, name: "Ginesh", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 25, name: "GOKUL K", designation: "Interior Designer", dept: "Interior & Exterior", role: "designer" },
    { sl: 26, name: "Gopal (soma)", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 27, name: "Gopal barikdar", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 28, name: "James TM", designation: "Sales Executive", dept: "Sales & Marketing", role: "employee" },
    { sl: 29, name: "Joshy Vasu", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 30, name: "Mahin KJ", designation: "Driver", dept: "Fleet & Logistics", role: "employee" },
    { sl: 31, name: "Manu Mahesh", designation: "Marketing Manager", dept: "Sales & Marketing", role: "management" },
    { sl: 32, name: "Mohammed Gulfam", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 33, name: "MS Arjun", designation: "AI Engineer", dept: "Engineering & Technology", role: "developer" },
    { sl: 34, name: "Nav Raj Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 35, name: "Neethu Vijayan", designation: "Front office Manager", dept: "Front Office Operations", role: "manager" },
    { sl: 36, name: "NIJI MANOJ", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 37, name: "Niranjan Bose", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 38, name: "Pappu kumar Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 39, name: "PRASANTH E.M", designation: "Site Supervisor", dept: "Site Operations", role: "employee" },
    { sl: 40, name: "PRATHEESH K S", designation: "Project Head IE", dept: "Executive Management", role: "management" },
    { sl: 41, name: "Rahul Das", designation: "Driver", dept: "Fleet & Logistics", role: "employee" },
    { sl: 42, name: "Rahul R Nair", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 43, name: "Raj Kumar Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 44, name: "Rajani Kanta Sabar", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 45, name: "RAJI KANNAN", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 46, name: "Raju Rana", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 47, name: "Ratheesh K S", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 48, name: "Ratheesh P R", designation: "Siganage Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 49, name: "REBEESH K S", designation: "Finance Manager", dept: "Accounts & Finance", role: "accounts" },
    { sl: 50, name: "REKHA MADHU", designation: "Sign Technician", dept: "Signage Production", role: "employee" },
    { sl: 51, name: "Remanan N N", designation: "Fabrication Manager", dept: "Fabrication & Welding", role: "employee" },
    { sl: 52, name: "Sabu (Joseph Antony)", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 53, name: "Saif Ali", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 54, name: "Sandeep C", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 55, name: "SHAHANA JABBAR", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 56, name: "SHINODH N T", designation: "Project Head Signage", dept: "Executive Management", role: "management" },
    { sl: 57, name: "SHYAM MURALI", designation: "Estimator", dept: "Executive Management", role: "management" },
    { sl: 58, name: "Siju Thomas", designation: "Site Supervisor", dept: "Site Operations", role: "employee" },
    { sl: 59, name: "Sineesh Sasi", designation: "Interior Designer", dept: "Interior & Exterior", role: "designer" },
    { sl: 60, name: "Sino V K", designation: "Accounts Manager", dept: "Accounts & Finance", role: "accounts" },
    { sl: 61, name: "Sona Francis", designation: "Graphic Designer", dept: "Signage", role: "designer" },
    { sl: 62, name: "Sreekuttan", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 63, name: "Sreelakshmi R", designation: "Front office Manager", dept: "Front Office Operations", role: "manager" },
    { sl: 64, name: "Sreeraj V S", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 65, name: "Stephin Pious", designation: "Driver", dept: "Fleet & Logistics", role: "employee" },
    { sl: 66, name: "Sukanto Mishal", designation: "CNC Operator", dept: "CNC & Machine Operations", role: "employee" },
    { sl: 67, name: "Sumesh B", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 68, name: "Sunil Aliyar", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 69, name: "Sunil Rana", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 70, name: "Sunil. C. M", designation: "House Keeping", dept: "Facility & Maintenance", role: "employee" },
    { sl: 71, name: "Tufail Alam Danish", designation: "Welder", dept: "Fabrication & Welding", role: "employee" },
    { sl: 72, name: "Vijesh A V", designation: "Site Supervisor", dept: "Site Operations", role: "employee" }
  ];

  db.all("SELECT id, name, role FROM users", [], (err, existing) => {
    if (err) return;
    const cleanStr = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const insertStmt = db.prepare("INSERT INTO users (name, role, specialization, department, email, password, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
    
    COMPANY_72_EMPLOYEES.forEach((emp) => {
      const c = cleanStr(emp.name);
      let found = (existing || []).find(u => cleanStr(u.name) === c);
      if (!found) {
        if (c === 'anishkumarmk' && existing.find(u => cleanStr(u.name) === 'anishkumar')) found = true;
        if (c === 'msarjun' && existing.find(u => cleanStr(u.name) === 'msarjun')) found = true;
        if (c === 'sinovk' && existing.find(u => cleanStr(u.name) === 'sino')) found = true;
        if (c === 'shinodhnt' && existing.find(u => cleanStr(u.name) === 'shinodnt')) found = true;
      }
      if (!found) {
        insertStmt.run(emp.name, emp.role, emp.designation, emp.dept, c + '@company.com', 'Staff@123', 'active');
      }
    });
    insertStmt.finalize();
  });

  // =========================================================================
  // 6. DETAILED EMPLOYEE PROFILE, PROMOTION & DOCUMENT VAULT TABLES
  // =========================================================================
  db.run(`
    CREATE TABLE IF NOT EXISTS employee_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      employee_code TEXT,
      joining_date TEXT,
      dob TEXT,
      gender TEXT,
      blood_group TEXT,
      marital_status TEXT,
      fathers_name TEXT,
      current_address TEXT,
      permanent_address TEXT,
      city TEXT,
      district TEXT,
      state TEXT,
      pincode TEXT,
      primary_phone TEXT,
      alternate_phone TEXT,
      emergency_contact_name TEXT,
      emergency_contact_relation TEXT,
      emergency_contact_phone TEXT,
      emergency_contact_address TEXT,
      designation TEXT,
      department TEXT,
      employment_type TEXT DEFAULT 'Full-time Permanent',
      work_shift TEXT DEFAULT 'Day Shift (9:00 AM - 6:00 PM)',
      work_location TEXT DEFAULT 'Inter Ext Pvt. Ltd. Office, Thodupuzha',
      reporting_manager TEXT,
      salary_ctc TEXT,
      bank_name TEXT,
      bank_account_no TEXT,
      bank_ifsc TEXT,
      bank_branch TEXT,
      aadhaar_no TEXT,
      pan_no TEXT,
      license_no TEXT,
      license_expiry TEXT,
      passport_no TEXT,
      uan_pf_no TEXT,
      esi_no TEXT,
      highest_qualification TEXT,
      experience_summary TEXT,
      skills TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  
  db.run(`
    CREATE TABLE IF NOT EXISTS employee_promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      effective_date TEXT NOT NULL,
      previous_designation TEXT,
      new_designation TEXT NOT NULL,
      previous_department TEXT,
      new_department TEXT,
      promotion_type TEXT DEFAULT 'Promotion',
      increment_amount TEXT,
      reason_notes TEXT,
      approved_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  
  db.run(`
    CREATE TABLE IF NOT EXISTS employee_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      doc_type TEXT NOT NULL,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      original_name TEXT NOT NULL,
      file_url TEXT NOT NULL,
      file_size INTEGER,
      mime_type TEXT,
      uploaded_by TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  
  db.run(`
    CREATE TABLE IF NOT EXISTS company_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      schedule_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      title TEXT NOT NULL,
      description TEXT,
      schedule_type TEXT DEFAULT 'task',
      priority TEXT DEFAULT 'medium',
      status TEXT DEFAULT 'scheduled',
      location TEXT,
      shift_name TEXT,
      notes TEXT,
      created_by_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  
  db.run(`CREATE INDEX IF NOT EXISTS idx_company_schedules_user_date ON company_schedules(user_id, schedule_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_company_schedules_date ON company_schedules(schedule_date)`);
  db.run(`ALTER TABLE company_schedules ADD COLUMN task_id INTEGER`, () => {});
  db.run(`CREATE INDEX IF NOT EXISTS idx_company_schedules_task_id ON company_schedules(task_id)`);

  db.run(`
    CREATE TABLE IF NOT EXISTS company_org_structure (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      structure_key TEXT UNIQUE NOT NULL DEFAULT 'primary_hierarchy',
      data TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_by TEXT
    )
  `);
});

require('./migrations/sqliteProjects')(db);
module.exports = db;
