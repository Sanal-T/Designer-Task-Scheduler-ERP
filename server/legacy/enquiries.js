const db = require('../database');

// Ensure enquiries_register table exists
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS enquiries_register (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER,
      department TEXT NOT NULL DEFAULT 'Signage', -- 'Signage', 'Interior', 'Exterior', 'Custom'
      sub_category TEXT,
      project_name TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_phone TEXT,
      client_email TEXT,
      site_location TEXT,
      reference TEXT DEFAULT 'Direct Enquiry', -- 'Manoj PM', 'James (Jimmy)', 'Marketing', 'Direct Enquiry', 'Existing Client', 'Social Media', 'Walk-in', 'Sibi', 'Leads'
      designer_id INTEGER,
      designer_name TEXT,
      start_date TEXT NOT NULL, -- YYYY-MM-DD
      target_date TEXT,
      design_assigned_date TEXT,
      design_approved_date TEXT,
      design_advance_status TEXT DEFAULT 'Pending', -- 'Pending', 'Received (30%)', 'Waived'
      design_advance_amount REAL DEFAULT 0,
      is_quote_requested INTEGER DEFAULT 0,
      quote_done_date TEXT,
      quotation_number TEXT,
      quotation_amount REAL DEFAULT 0,
      execution_advance_status TEXT DEFAULT 'Pending', -- 'Pending', 'Received (50-60%)'
      execution_advance_amount REAL DEFAULT 0,
      final_balance_amount REAL DEFAULT 0,
      job_card_no TEXT,
      job_card_date TEXT,
      status TEXT NOT NULL DEFAULT 'Enquiry', -- 'Enquiry', 'Details Pending', 'Site Visit Scheduled', 'Design Pending', 'Designing', 'Design Approved', 'Quote Pending', 'Quote Sent', 'Quote Approval Pending', 'Hold', 'Work Confirmed', 'Under Production', 'Under Installation', 'Completed', 'Drop Works', 'Dropped'
      drop_reason TEXT,
      site_visit_date TEXT,
      site_supervisor_id INTEGER,
      site_supervisor_name TEXT,
      remarks TEXT,
      follow_up_date TEXT,
      follow_up_notes TEXT,
      priority TEXT DEFAULT 'Normal', -- 'Normal', 'High', 'Urgent'
      workflow_stage INTEGER DEFAULT 1,
      linked_task_id INTEGER,
      linked_task_title TEXT,
      linked_quotation_id INTEGER,
      linked_work_confirmed_id INTEGER,
      created_by_id INTEGER,
      created_by_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_dept ON enquiries_register(department)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries_register(status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_date ON enquiries_register(start_date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_client ON enquiries_register(client_name)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_phone ON enquiries_register(client_phone)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_enquiries_job_card ON enquiries_register(job_card_no)`);

  // Ensure drop_reason column exists on existing SQLite / PostgreSQL tables
  const addDropReasonSql = process.env.DATABASE_URL
    ? 'ALTER TABLE enquiries_register ADD COLUMN IF NOT EXISTS drop_reason TEXT'
    : 'ALTER TABLE enquiries_register ADD COLUMN drop_reason TEXT';
  db.run(addDropReasonSql, () => {});

  // Seed initial authentic records from company Google Sheets if table is fresh
  db.get('SELECT COUNT(*) as count FROM enquiries_register', [], (err, row) => {
    if (err) return;
    if (row && row.count === 0) {
      console.log('Seeding initial authentic company Enquiries Register entries from Google Sheet...');
      const seedData = [
        {
          sl_no: 1,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Vivekanand Central School',
          reference: 'Manoj PM',
          start_date: '2025-05-14',
          status: 'Enquiry',
          site_location: 'Karunagappally',
          client_name: 'Shobakumar',
          client_phone: '+91 9847154639',
          remarks: '15 & 25 No Response. Secondary: 8113897789 & 9447307901'
        },
        {
          sl_no: 2,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Total Square',
          reference: 'Marketing',
          start_date: '2025-05-16',
          status: 'Hold',
          site_location: 'Calicut',
          client_name: 'Sabeer',
          client_phone: '+91 9047240639',
          remarks: 'design approval pending from client management'
        },
        {
          sl_no: 3,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Baby Memorial Hospital Arch',
          reference: 'Manoj PM',
          start_date: '2025-05-20',
          status: 'Hold',
          site_location: 'Calicut',
          client_name: 'Santhosh',
          client_phone: '+91 9847012345',
          remarks: 'design from client side pending'
        },
        {
          sl_no: 4,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Sree Gokulam School Cherthala (Wall Vinyl)',
          reference: 'Manoj PM',
          start_date: '2025-05-21',
          status: 'Hold',
          site_location: 'Cherthala',
          client_name: 'School Principal',
          client_phone: '+91 9447123980',
          remarks: 'Need to call - (Mr. Manoj PM)'
        },
        {
          sl_no: 5,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'D Care Clinic',
          reference: 'James (Jimmy)',
          start_date: '2025-06-26',
          status: 'Hold',
          site_location: 'Thodupuzha',
          client_name: 'Management',
          client_phone: '+91 8281827138',
          remarks: 'customer will visit office (20.6.25)'
        },
        {
          sl_no: 6,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'D Care Speciality Center',
          reference: 'Manu Mahesh',
          start_date: '2025-06-26',
          status: 'Hold',
          site_location: 'Thripunithura',
          client_name: 'Dr Joseph K',
          client_phone: '+91 9846123456',
          remarks: 'Entire new 3D elevation design requested'
        },
        {
          sl_no: 7,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Al Amana Hypermarket',
          reference: 'Manoj PM',
          start_date: '2025-06-28',
          status: 'Quote - Confirmed',
          site_location: 'Calicut',
          client_name: 'Sanje',
          client_phone: '+91 9448831638',
          job_card_no: 'JC-4263',
          job_card_date: '2025-07-02',
          remarks: 'Work confirmed with 50% advance. Execution pending.'
        },
        {
          sl_no: 8,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Neshi Urban Apparels',
          reference: 'Manoj PM',
          start_date: '2025-06-30',
          status: 'Quote - Approval Pending',
          site_location: 'Calicut',
          client_name: 'Babik',
          client_phone: '+91 9946808621',
          remarks: 'Need to call for quote sign-off'
        },
        {
          sl_no: 9,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Grand Bay Hotel & Suites',
          reference: 'Direct Enquiry',
          start_date: '2025-07-05',
          status: 'Hold',
          site_location: 'Thodupuzha',
          client_name: 'Balu',
          client_phone: '+91 9544321689',
          remarks: 'Client postponed renovation to post-monsoon'
        },
        {
          sl_no: 10,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Ocean Bank Regional Branch',
          reference: 'Manoj PM',
          start_date: '2025-07-15',
          status: 'Quote - Approval Pending',
          site_location: 'Kottayam',
          client_name: 'O.M Biju',
          client_phone: '+91 9745265431',
          remarks: 'Need to call - Follow up scheduled with Mr. Manoj PM'
        },
        {
          sl_no: 11,
          department: 'Signage',
          designer_name: 'Sona Francis',
          project_name: 'Rose Boutique & Bridal',
          reference: 'Direct Enquiry',
          start_date: '2025-08-09',
          design_approved_date: '2025-08-15',
          status: 'Hold',
          site_location: 'Thodupuzha',
          client_name: 'Joy',
          client_phone: '+91 9895257229',
          remarks: 'Pending civil modification in shop before installation'
        },
        {
          sl_no: 12,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Seetha Vessels Wholesale',
          reference: 'Manoj PM',
          start_date: '2025-08-19',
          design_approved_date: '2025-09-10',
          status: 'Quote - Approval Pending',
          site_location: 'Calicut',
          client_name: 'Jaleel',
          client_phone: '+91 9847127287',
          remarks: 'Client hold till December budget allocation'
        },
        {
          sl_no: 13,
          department: 'Signage',
          designer_name: 'Sona Francis',
          project_name: 'N Martin Lifestyle',
          reference: 'Interext - Existing Client',
          start_date: '2025-09-10',
          design_approved_date: '2025-09-10',
          status: 'Hold',
          site_location: 'Thodupuzha',
          client_name: 'Bincy',
          client_phone: '+91 9847647895',
          remarks: 'Existing client enquiry. Need to call (Mr. Manoj PM)'
        },
        {
          sl_no: 14,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Accolades Integrated Solutions',
          reference: 'Direct Enquiry',
          start_date: '2025-09-20',
          status: 'Quote - Approval Pending',
          site_location: 'Vennala, Ernakulam',
          client_name: 'Nibil',
          client_phone: '+91 9446419709',
          remarks: 'Confirmed verbal agreement; waiting for 50% advance token'
        },
        {
          sl_no: 15,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Danama Coffee Roasters',
          reference: 'Sibi',
          start_date: '2025-09-30',
          design_approved_date: '2025-09-30',
          status: 'Quote - Approval Pending',
          site_location: 'Kottayam',
          client_name: 'Michael',
          client_phone: '+91 7736547030',
          remarks: 'After on-site civil completion client will contact for mounting'
        },
        {
          sl_no: 16,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Fosey S/S Pole Board & Pylon',
          reference: 'Manoj PM',
          start_date: '2025-10-07',
          design_approved_date: '2025-10-07',
          status: 'Quote - Approval Pending',
          site_location: 'Muvattupuzha',
          client_name: 'Paulson',
          client_phone: '+91 7949646060',
          quotation_number: 'QT-2026-402',
          remarks: 'Quote revision submitted; awaiting executive approval'
        },
        {
          sl_no: 17,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Star Bakery Multi-Branch',
          reference: 'James (Jimmy)',
          start_date: '2025-10-11',
          design_approved_date: '2025-10-14',
          status: 'Quote - Approval Pending',
          site_location: 'Choondakuzhy',
          client_name: 'Muthadutty',
          client_phone: '+91 9207449553',
          job_card_no: 'JC-481',
          remarks: 'Client visiting office for sample material inspection'
        },
        {
          sl_no: 18,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Carmel Church Jubilee Arch & Board',
          reference: 'James (Jimmy)',
          start_date: '2025-10-15',
          design_approved_date: '2025-10-15',
          status: 'Quote - Approval Pending',
          site_location: 'Thodupuzha',
          client_name: 'Denyson',
          client_phone: '+91 9446571924',
          job_card_no: 'JC-501',
          remarks: 'James needs to meet church committee in person'
        },
        {
          sl_no: 19,
          department: 'Signage',
          designer_name: 'Shahana Jabbar',
          project_name: 'Cochin Special Economic Zone (CSEZ)',
          reference: 'Manoj PM',
          start_date: '2025-10-15',
          design_approved_date: '2025-10-16',
          status: 'Quote - Approval Pending',
          site_location: 'Kakkanad, Ernakulam',
          client_name: 'Sarath',
          client_phone: '+91 7510181107',
          job_card_no: 'JC-480',
          remarks: 'Official government tender quote submitted'
        },
        {
          sl_no: 20,
          department: 'Signage',
          designer_name: 'Niranjan Bose',
          project_name: 'Al Azhar Medical College Main Pylon Board',
          reference: 'Interext - Existing Client',
          start_date: '2026-10-27',
          status: 'Enquiry',
          site_location: 'Valakkuzhi, Thodupuzha',
          client_name: 'Sudheesh (Admin Head)',
          client_phone: '+91 8087720144',
          remarks: 'Awaiting site height clearances and electrical feed details'
        },
        {
          sl_no: 21,
          department: 'Signage',
          designer_name: 'Akhil P Kumar',
          project_name: 'Malabar Village Restaurant (Rear Wing) LED Board',
          reference: 'Interext - Existing Client',
          start_date: '2026-10-28',
          status: 'Design - In Progress',
          site_location: 'Kolancheri',
          client_name: 'Sudheesh',
          client_phone: '+91 9497746146',
          remarks: '3D letters concept and backlit acrylic box design in progress'
        },
        {
          sl_no: 22,
          department: 'Signage',
          designer_name: 'Sona Francis',
          project_name: 'Kalyan Silks Festival Display',
          reference: 'Direct Enquiry',
          start_date: '2026-11-03',
          design_approved_date: '2026-11-03',
          status: 'Quote - Approval Pending',
          site_location: 'Thodupuzha',
          client_name: 'Prince (Store Manager)',
          client_phone: '+91 7034789500',
          remarks: 'Client reviewing quotation. WhatsApp notification dispatched.'
        },
        {
          sl_no: 23,
          department: 'Exterior',
          designer_name: 'George Thomas',
          project_name: 'Grand Kerala Convention Centre Facade ACP & Structural Glazing',
          reference: 'Manoj PM',
          start_date: '2026-11-02',
          design_approved_date: '2026-11-08',
          status: 'Quote - Confirmed',
          site_location: 'Thrissur',
          client_name: 'Somanathan Nair',
          client_phone: '+91 9847113344',
          job_card_no: 'JC-EXT-104',
          job_card_date: '2026-11-09',
          remarks: 'Structural double-glazed facade and HPL exterior louvers. 50% execution advance received.'
        },
        {
          sl_no: 24,
          department: 'Interior',
          designer_name: 'Gokul K',
          project_name: 'Falcon Corporate Headquarters Interior Fit-out',
          reference: 'James (Jimmy)',
          start_date: '2026-11-05',
          status: 'Design - In Progress',
          site_location: 'Kakkanad Infopark, Kochi',
          client_name: 'Rejith Kumar (Director)',
          client_phone: '+91 9745881122',
          remarks: '30% Design advance received. 3D renders, mood boards, and acoustic wall cladding detailing.'
        },
        {
          sl_no: 25,
          department: 'Exterior',
          designer_name: 'Deepthy K C',
          project_name: 'Skyline Heights Architectural Canopy & Roofing',
          reference: 'Direct Enquiry',
          start_date: '2026-11-08',
          status: 'Reccee',
          site_location: 'Calicut',
          client_name: 'Haris Mohammed',
          client_phone: '+91 9447226688',
          site_visit_date: '2026-11-14',
          site_supervisor_name: 'Siju Thomas',
          remarks: 'On-site measurement and structural steel inspection scheduled with Site Supervisor.'
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO enquiries_register (
          sl_no, department, designer_name, project_name, reference,
          start_date, design_approved_date, status, site_location, client_name,
          client_phone, quotation_number, job_card_no, job_card_date, remarks, site_visit_date, site_supervisor_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      seedData.forEach(item => {
        stmt.run(
          item.sl_no,
          item.department,
          item.designer_name || null,
          item.project_name,
          item.reference || 'Direct Enquiry',
          item.start_date,
          item.design_approved_date || null,
          item.status || 'Enquiry',
          item.site_location || null,
          item.client_name,
          item.client_phone || null,
          item.quotation_number || null,
          item.job_card_no || null,
          item.job_card_date || null,
          item.remarks || null,
          item.site_visit_date || null,
          item.site_supervisor_name || null
        );
      });
      stmt.finalize();
    }
  });
});
