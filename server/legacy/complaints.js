const db = require('../database');

// Ensure complaints_register table exists
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS complaints_register (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER,
      complaint_date TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT,
      category TEXT NOT NULL,
      complaint_details TEXT NOT NULL,
      delayed_date TEXT,
      rectified_date TEXT,
      rectified_by TEXT,
      billing_warranty_type TEXT DEFAULT 'Under Assessment',
      bill_amount REAL DEFAULT 0,
      bill_reference TEXT,
      warranty_details TEXT,
      status TEXT DEFAULT 'pending',
      linked_task_id INTEGER,
      linked_task_title TEXT,
      assigned_to_id INTEGER,
      assigned_to_name TEXT,
      created_by_id INTEGER,
      created_by_name TEXT,
      resolution_notes TEXT,
      priority TEXT DEFAULT 'Medium',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints_register(category)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints_register(status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_complaints_date ON complaints_register(complaint_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_complaints_linked_task ON complaints_register(linked_task_id)`);

  // Seed initial realistic complaints if table is empty
  db.get('SELECT COUNT(*) as count FROM complaints_register', [], (err, row) => {
    if (err) return;
    if (row && row.count === 0) {
      console.log('Seeding initial realistic Complaints Register entries...');
      const seedData = [
        {
          sl_no: 1,
          complaint_date: '2026-11-01',
          client_name: 'Polson Bakery',
          client_phone: '+91 98471 22334',
          category: 'Signage',
          complaint_details: 'Front LED sign board letter flickering during evening hours. Power supply driver needs replacement.',
          delayed_date: '2026-11-05',
          rectified_date: '2026-11-04',
          billing_warranty_type: 'Free Under Warranty',
          bill_amount: 0,
          bill_reference: 'WAR-SIGN-2026-08',
          warranty_details: '1 Year Warranty valid till Aug 2027',
          status: 'rectified',
          linked_task_id: 1,
          linked_task_title: 'Polson Bakery - Signage LED Module',
          assigned_to_name: 'Shinod N T',
          created_by_name: 'Sreelakshmi R',
          resolution_notes: 'Replaced 12V 30A Meanwell LED power supply unit and re-sealed water gasket. Tested ok.'
        },
        {
          sl_no: 2,
          complaint_date: '2026-11-03',
          client_name: 'Gokulam Park Mysore',
          client_phone: '+91 94470 55667',
          category: 'Interior',
          complaint_details: 'Reception wall acoustic panelling joint misalignment and mild warping on right wing section.',
          delayed_date: '2026-11-08',
          rectified_date: null,
          billing_warranty_type: 'Under Assessment',
          bill_amount: 0,
          bill_reference: '',
          warranty_details: 'Interior Fit-out handover Sep 2026',
          status: 'delayed',
          linked_task_id: 2,
          linked_task_title: 'GOKULAM PARK MYSORE - Interior Panelling',
          assigned_to_name: 'Pratheesh K S',
          created_by_name: 'Neethu Vijayan',
          resolution_notes: 'Technician dispatched for re-clamping and realignment.'
        },
        {
          sl_no: 3,
          complaint_date: '2026-11-04',
          client_name: 'Al Azhar Medical College',
          client_phone: '+91 97450 11223',
          category: 'Exterior',
          complaint_details: 'Main entrance ACP cladding panel loose bracket due to high wind; requires re-riveting & structural silicon.',
          delayed_date: '2026-11-10',
          rectified_date: null,
          billing_warranty_type: 'Under Assessment',
          bill_amount: 0,
          bill_reference: 'EXT-2026-04',
          warranty_details: 'Under annual maintenance contract',
          status: 'pending',
          linked_task_id: 5,
          linked_task_title: 'AL AZHAR MEDICAL COLLEGE - ACP Cladding',
          assigned_to_name: 'Pratheesh K S',
          created_by_name: 'Neethu Vijayan',
          resolution_notes: ''
        },
        {
          sl_no: 4,
          complaint_date: '2026-11-05',
          client_name: 'SIP Abacus Academy',
          client_phone: '+91 98950 88990',
          category: 'Signage',
          complaint_details: 'Backlit glow signboard vinyl peeling at bottom left corner due to direct rain exposure.',
          delayed_date: '2026-11-09',
          rectified_date: null,
          billing_warranty_type: 'Billed / Chargeable',
          bill_amount: 3200,
          bill_reference: 'INV-2026-1105',
          warranty_details: 'Post warranty physical wear & tear',
          status: 'pending',
          linked_task_id: 4,
          linked_task_title: 'SIP ABACUS - Glow Sign Vinyl',
          assigned_to_name: 'Shinod N T',
          created_by_name: 'Sreelakshmi R',
          resolution_notes: ''
        },
        {
          sl_no: 5,
          complaint_date: '2026-11-02',
          client_name: 'Grand Hyatt Convention',
          client_phone: '+91 98460 33445',
          category: 'Interior',
          complaint_details: 'Executive VIP lounge ceiling cove lighting wooden frame edge loose.',
          delayed_date: '2026-11-06',
          rectified_date: '2026-11-06',
          billing_warranty_type: 'Free Under Warranty',
          bill_amount: 0,
          bill_reference: 'WAR-INT-883',
          warranty_details: 'Standard interior execution warranty',
          status: 'rectified',
          linked_task_id: null,
          linked_task_title: '',
          assigned_to_name: 'Pratheesh K S',
          created_by_name: 'Manoj P M',
          resolution_notes: 'Completed re-anchoring with stainless steel brackets and touch-up PU polish.'
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO complaints_register (
          sl_no, complaint_date, client_name, client_phone, category,
          complaint_details, delayed_date, rectified_date, billing_warranty_type,
          bill_amount, bill_reference, warranty_details, status,
          linked_task_id, linked_task_title, assigned_to_name, created_by_name, resolution_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      seedData.forEach(item => {
        stmt.run(
          item.sl_no, item.complaint_date, item.client_name, item.client_phone, item.category,
          item.complaint_details, item.delayed_date, item.rectified_date, item.billing_warranty_type,
          item.bill_amount, item.bill_reference, item.warranty_details, item.status,
          item.linked_task_id, item.linked_task_title, item.assigned_to_name, item.created_by_name, item.resolution_notes
        );
      });
      stmt.finalize();
    }
  });
});
