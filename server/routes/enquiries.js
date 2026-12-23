const express = require('express');
const router = express.Router();
const db = require('../database');
const workflowOptions = require('../../client/src/workflowStatuses.json');
const workflowValues = new Set(workflowOptions.map(option => option.value));
const feedbackEligible = status => ['completed', 'feedback - pending', 'feedback - completed'].includes(String(status || '').trim().toLowerCase());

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

if (!process.env.DATABASE_URL) require('../migrations/sqliteWorkflow')(db);

function isDroppedStatus(status) {
  return ['dropped', 'drop works', 'quote - dropped'].includes(String(status || '').trim().toLowerCase());
}

/**
 * Helper: Resolve Department/Division visibility permissions:
 * - Shinod N T (id 33): Strictly Signage only
 * - Pratheesh K S (id 21): Strictly Interior & Exterior only
 * - Manoj P M (Director), Anish Kumar (GM), Front Office, Accounts, Developers: All
 */
function resolveDivisionPermissions(userId, userRole, userName) {
  const numId = Number(userId || 0);
  const name = String(userName || '').toLowerCase();

  if (numId === 33 || name.includes('shinod')) {
    return { isRestricted: true, allowedDepartments: ['Signage'], roleTitle: 'Project Head - Signage' };
  }
  if (numId === 21 || name.includes('pratheesh')) {
    return { isRestricted: true, allowedDepartments: ['Interior', 'Exterior'], roleTitle: 'Project Head - Interior & Exterior' };
  }
  return { isRestricted: false, allowedDepartments: null, roleTitle: 'Executive / General' };
}

// -------------------------------------------------------------
// GET /api/enquiries - List all enquiries with search, filters & permissions
// -------------------------------------------------------------
router.get('/', (req, res) => {
  const { department, status, search, from_date, to_date, designer_id } = req.query;
  const userId = req.headers['x-user-id'] || req.query.user_id;
  const userRole = req.headers['x-user-role'] || req.query.user_role;
  const userName = req.headers['x-user-name'] || req.query.user_name;

  const perm = resolveDivisionPermissions(userId, userRole, userName);

  let query = `SELECT * FROM enquiries_register WHERE 1=1`;
  const params = [];

  // Division access control
  if (perm.isRestricted && perm.allowedDepartments && perm.allowedDepartments.length > 0) {
    const placeholders = perm.allowedDepartments.map(() => '?').join(', ');
    query += ` AND department IN (${placeholders})`;
    params.push(...perm.allowedDepartments);
  }

  // Explicit department filter
  if (department && department !== 'All' && department !== 'All Departments') {
    query += ` AND department = ?`;
    params.push(department);
  }

  // Status filter
  if (status && status !== 'All') {
    query += ` AND status = ?`;
    params.push(status);
  }

  // Designer filter
  if (designer_id) {
    query += ` AND designer_id = ?`;
    params.push(designer_id);
  }

  // Date range filter
  if (from_date) {
    query += ` AND start_date >= ?`;
    params.push(from_date);
  }
  if (to_date) {
    query += ` AND start_date <= ?`;
    params.push(to_date);
  }

  // Global search
  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    query += ` AND (
      client_name LIKE ? OR 
      client_phone LIKE ? OR 
      project_name LIKE ? OR 
      site_location LIKE ? OR 
      reference LIKE ? OR 
      designer_name LIKE ? OR 
      job_card_no LIKE ? OR 
      quotation_number LIKE ? OR 
      remarks LIKE ? OR
      drop_reason LIKE ?
    )`;
    params.push(term, term, term, term, term, term, term, term, term, term);
  }

  query += ` ORDER BY sl_no DESC, id DESC`;

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error fetching enquiries:', err.message);
      return res.status(500).json({ error: 'Failed to fetch enquiries' });
    }
    res.json({
      enquiries: rows || [],
      count: rows ? rows.length : 0,
      permissions: perm
    });
  });
});

// -------------------------------------------------------------
// GET /api/enquiries/dropdown-options - Get all customizable dropdown choices
// -------------------------------------------------------------
router.get('/dropdown-options', (req, res) => {
  db.all('SELECT * FROM enquiry_dropdown_configs ORDER BY category, sort_order ASC, id ASC', [], (err, rows) => {
    if (err) {
      console.error('Error fetching dropdown options:', err.message);
      return res.status(500).json({ error: 'Failed to fetch dropdown options' });
    }
    const grouped = {
      department: [],
      priority: [],
      reference: [],
      status: []
    };
    (rows || []).forEach(r => {
      if (!grouped[r.category]) grouped[r.category] = [];
      grouped[r.category].push(r);
    });
    grouped.status = workflowOptions.map(option => ({ ...option, category: 'status' }));
    res.json({ success: true, options: grouped });
  });
});

// -------------------------------------------------------------
// POST /api/enquiries/dropdown-options - Add new dropdown option
// -------------------------------------------------------------
router.post('/dropdown-options', (req, res) => {
  const { category, value, color, bg_color } = req.body;
  if (!category || !value || !value.trim()) {
    return res.status(400).json({ error: 'Category and value are required' });
  }

  const cleanVal = value.trim();
  const cleanCat = category.toLowerCase().trim();
  if (cleanCat === 'status') return res.status(400).json({ error: 'Workflow statuses are fixed.' });

  db.get('SELECT MAX(sort_order) as max_sort FROM enquiry_dropdown_configs WHERE category = ?', [cleanCat], (err, row) => {
    const nextSort = (row && row.max_sort ? row.max_sort : 0) + 1;
    const finalBg = bg_color || '#e5e7eb';
    const finalColor = color || '#374151';

    const insertSql = `
      INSERT INTO enquiry_dropdown_configs (category, value, color, bg_color, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `;

    db.run(insertSql, [cleanCat, cleanVal, finalColor, finalBg, nextSort], function(insErr) {
      if (insErr) {
        console.error('Error inserting dropdown option:', insErr.message);
        return res.status(500).json({ error: 'Option might already exist or DB error' });
      }

      const newId = this.lastID;
      db.get('SELECT * FROM enquiry_dropdown_configs WHERE id = ?', [newId], (fErr, newRow) => {
        const io = req.app.get('io');
        if (io) {
          io.emit('enquiry_dropdowns_updated', { action: 'create', item: newRow });
        }
        res.status(201).json({ success: true, option: newRow });
      });
    });
  });
});

// -------------------------------------------------------------
// PUT /api/enquiries/dropdown-options/:id - Edit existing dropdown option
// -------------------------------------------------------------
router.put('/dropdown-options/:id', (req, res) => {
  const { id } = req.params;
  const { value, color, bg_color } = req.body;

  if (!value || !value.trim()) {
    return res.status(400).json({ error: 'Value is required' });
  }

  const cleanVal = value.trim();

  db.get('SELECT * FROM enquiry_dropdown_configs WHERE id = ?', [id], (err, oldRow) => {
    if (err || !oldRow) {
      return res.status(404).json({ error: 'Dropdown option not found' });
    }

    if (oldRow.category === 'status') return res.status(400).json({ error: 'Workflow statuses are fixed.' });
    const finalBg = bg_color || oldRow.bg_color;
    const finalColor = color || oldRow.color;
    const updateSql = `
      UPDATE enquiry_dropdown_configs
      SET value = ?, color = ?, bg_color = ?
      WHERE id = ?
    `;

    db.run(updateSql, [cleanVal, finalColor, finalBg, id], function(uErr) {
      if (uErr) {
        console.error('Error updating dropdown option:', uErr.message);
        return res.status(500).json({ error: 'Failed to update dropdown option' });
      }

      // If value changed, sync existing rows in enquiries_register
      if (oldRow.value !== cleanVal) {
        let col = null;
        if (oldRow.category === 'department') col = 'department';
        else if (oldRow.category === 'priority') col = 'priority';
        else if (oldRow.category === 'reference') col = 'reference';
        else if (oldRow.category === 'status') col = 'status';

        if (col) {
          db.run(`UPDATE enquiries_register SET ${col} = ? WHERE ${col} = ?`, [cleanVal, oldRow.value], () => {});
        }
      }

      db.get('SELECT * FROM enquiry_dropdown_configs WHERE id = ?', [id], (fErr, updatedRow) => {
        const io = req.app.get('io');
        if (io) {
          io.emit('enquiry_dropdowns_updated', { action: 'update', item: updatedRow, oldItem: oldRow });
        }
        res.json({ success: true, option: updatedRow });
      });
    });
  });
});

// -------------------------------------------------------------
// DELETE /api/enquiries/dropdown-options/:id - Delete dropdown option
// -------------------------------------------------------------
router.delete('/dropdown-options/:id', (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM enquiry_dropdown_configs WHERE id = ?', [id], (err, oldRow) => {
    if (err || !oldRow) {
      return res.status(404).json({ error: 'Dropdown option not found' });
    }

    if (oldRow.category === 'status') return res.status(400).json({ error: 'Workflow statuses are fixed.' });
    db.run('DELETE FROM enquiry_dropdown_configs WHERE id = ?', [id], function(dErr) {
      if (dErr) {
        console.error('Error deleting dropdown option:', dErr.message);
        return res.status(500).json({ error: 'Failed to delete dropdown option' });
      }

      const io = req.app.get('io');
      if (io) {
        io.emit('enquiry_dropdowns_updated', { action: 'delete', id: Number(id), category: oldRow.category });
      }
      res.json({ success: true, message: 'Option deleted' });
    });
  });
});

// -------------------------------------------------------------
// GET /api/enquiries/stats - Summary metrics for header KPI cards
// -------------------------------------------------------------
router.get('/stats', (req, res) => {
  const userId = req.headers['x-user-id'] || req.query.user_id;
  const userRole = req.headers['x-user-role'] || req.query.user_role;
  const userName = req.headers['x-user-name'] || req.query.user_name;

  const perm = resolveDivisionPermissions(userId, userRole, userName);

  let whereClause = '1=1';
  const params = [];
  if (perm.isRestricted && perm.allowedDepartments && perm.allowedDepartments.length > 0) {
    const placeholders = perm.allowedDepartments.map(() => '?').join(', ');
    whereClause += ` AND department IN (${placeholders})`;
    params.push(...perm.allowedDepartments);
  }

  const query = `
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status IN ('Enquiry', 'Proposal', 'Reccee', 'Details Pending') THEN 1 ELSE 0 END) as pending_details,
      SUM(CASE WHEN status IN ('Design - In Progress', 'Design - Approval Pending', 'Design Pending', 'Designing') THEN 1 ELSE 0 END) as in_design,
      SUM(CASE WHEN status IN ('Estimation - Pending', 'Estimation - Completed', 'Quotation - Pending', 'Quotation - Completed', 'Quotation - Send', 'Quote - Approval Pending', 'Quote Pending', 'Quote Approval Pending') THEN 1 ELSE 0 END) as pending_quote,
      SUM(CASE WHEN status IN ('Quote - Hold', 'Production - Hold', 'Billing - Hold', 'Hold') THEN 1 ELSE 0 END) as on_hold,
      SUM(CASE WHEN status IN ('Quote - Confirmed', 'Work Confirmed', 'Under Production', 'Under Installation', 'Completed', 'Production - Details Sent to Production', 'Production - Work in Progress', 'Production - Hold', 'Production - Completed', 'Installation - Pending', 'Installation - Progress', 'Installation - Completed', 'Billing - Completed', 'Billing - Send to Client', 'Billing - Hold', 'Payment - Advance Received', 'Payment - Full Amount Received', 'Payment - Closed', 'Feedback - Pending', 'Feedback - Completed') THEN 1 ELSE 0 END) as work_confirmed,
      SUM(CASE WHEN status IN ('Feedback - Completed', 'Completed') THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN department = 'Signage' THEN 1 ELSE 0 END) as signage_count,
      SUM(CASE WHEN department = 'Interior' THEN 1 ELSE 0 END) as interior_count,
      SUM(CASE WHEN department = 'Exterior' THEN 1 ELSE 0 END) as exterior_count
    FROM enquiries_register
    WHERE ${whereClause}
  `;

  db.get(query, params, (err, stats) => {
    if (err) {
      console.error('Error calculating enquiry stats:', err.message);
      return res.status(500).json({ error: 'Failed to fetch statistics' });
    }
    res.json(stats || {});
  });
});

// -------------------------------------------------------------
// POST /api/enquiries - Create a new enquiry
// -------------------------------------------------------------
router.post('/', (req, res) => {
  const {
    department = 'Signage',
    sub_category,
    project_name,
    client_name,
    client_phone,
    client_email,
    site_location,
    reference = 'Direct Enquiry',
    designer_id,
    designer_name,
    start_date,
    target_date,
    design_advance_status = 'Pending',
    design_advance_amount = 0,
    status = 'Enquiry',
    drop_reason,
    site_visit_date,
    site_supervisor_id,
    site_supervisor_name,
    remarks,
    follow_up_date,
    follow_up_notes,
    priority = 'Normal',
    created_by_id,
    created_by_name
  } = req.body;

  const finalProjectName = (project_name && project_name.trim()) ? project_name.trim() : 'New Project';
  const finalClientName = (client_name && client_name.trim()) ? client_name.trim() : 'New Client';
  const finalStatus = status || 'Enquiry';
  if (!workflowValues.has(finalStatus)) return res.status(400).json({ error: 'Select a valid workflow status.' });
  const finalDropReason = (isDroppedStatus(finalStatus) && drop_reason && String(drop_reason).trim())
    ? String(drop_reason).trim()
    : null;

  // Calculate next sequential sl_no
  db.get('SELECT MAX(sl_no) as max_sl FROM enquiries_register', [], (err, row) => {
    const nextSl = (row && row.max_sl ? row.max_sl : 0) + 1;
    const finalStartDate = start_date || new Date().toISOString().split('T')[0];

    const insertSql = `
      INSERT INTO enquiries_register (
        sl_no, department, sub_category, project_name, client_name, client_phone,
        client_email, site_location, reference, designer_id, designer_name,
        start_date, target_date, design_advance_status, design_advance_amount,
        status, drop_reason, site_visit_date, site_supervisor_id, site_supervisor_name,
        remarks, follow_up_date, follow_up_notes, priority, created_by_id, created_by_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      nextSl,
      department || 'Signage',
      sub_category || null,
      finalProjectName,
      finalClientName,
      client_phone || null,
      client_email || null,
      site_location || null,
      reference || 'Direct Enquiry',
      designer_id || null,
      designer_name || null,
      finalStartDate,
      target_date || null,
      design_advance_status,
      design_advance_amount,
      finalStatus,
      finalDropReason,
      site_visit_date || null,
      site_supervisor_id || null,
      site_supervisor_name || null,
      remarks || null,
      follow_up_date || null,
      follow_up_notes || null,
      priority || 'Normal',
      created_by_id || null,
      created_by_name || null
    ];

    db.run(insertSql, params, function(insertErr) {
      if (insertErr) {
        console.error('Error creating enquiry:', insertErr.message);
        return res.status(500).json({ error: 'Failed to create enquiry record' });
      }

      const newId = this.lastID;
      db.get('SELECT * FROM enquiries_register WHERE id = ?', [newId], (fetchErr, newRow) => {
        // Broadcast real-time Socket.io update
        const io = req.app.get('io');
        if (io) {
          io.emit('enquiry_created', newRow);
        }
        res.status(201).json(newRow);
      });
    });
  });
});

// -------------------------------------------------------------
// PUT /api/enquiries/:id - Update an enquiry
// -------------------------------------------------------------
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const updates = { ...req.body };

  delete updates.id;
  delete updates.created_at;

  // Whitelist safe column names
  const allowedCols = [
    'sl_no', 'department', 'sub_category', 'project_name', 'client_name', 'client_phone',
    'client_email', 'site_location', 'reference', 'designer_id', 'designer_name',
    'start_date', 'target_date', 'design_assigned_date', 'design_approved_date',
    'design_advance_status', 'design_advance_amount', 'is_quote_requested', 'quote_done_date',
    'quotation_number', 'quotation_amount', 'execution_advance_status', 'execution_advance_amount',
    'final_balance_amount', 'job_card_no', 'job_card_date', 'status', 'drop_reason', 'site_visit_date',
    'site_supervisor_id', 'site_supervisor_name', 'remarks', 'follow_up_date', 'follow_up_notes',
    'priority', 'workflow_stage', 'linked_task_id', 'linked_task_title', 'linked_quotation_id',
    'linked_work_confirmed_id'
  ];

  // Clear drop_reason automatically whenever status moves away from 'Dropped'
  if (updates.status !== undefined && !isDroppedStatus(updates.status)) {
    updates.drop_reason = null;
  } else if (updates.drop_reason !== undefined) {
    updates.drop_reason = (updates.drop_reason && String(updates.drop_reason).trim())
      ? String(updates.drop_reason).trim()
      : null;
  }

  const validKeys = Object.keys(updates).filter(k => allowedCols.includes(k));
  if (validKeys.length === 0) {
    return res.status(400).json({ error: 'No valid columns provided' });
  }

  const applyUpdate = () => {
    const setClauses = validKeys.map(k => `${k} = ?`);
    setClauses.push('updated_at = CURRENT_TIMESTAMP');
    const values = validKeys.map(k => updates[k]);
    values.push(id);

    const sql = `UPDATE enquiries_register SET ${setClauses.join(', ')} WHERE id = ?`;

    db.run(sql, values, function(err) {
      if (err) {
        console.error('Error updating enquiry:', err.message);
        return res.status(500).json({ error: 'Failed to update enquiry' });
      }

      db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (fetchErr, updatedRow) => {
        const io = req.app.get('io');
        if (io) {
          io.emit('enquiry_updated', updatedRow);
        }
        res.json(updatedRow);
      });
    });
  };

  if (updates.status !== undefined && !workflowValues.has(updates.status)) {
    db.get('SELECT status FROM enquiries_register WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: 'Failed to update enquiry' });
      if (!row) return res.status(404).json({ error: 'Enquiry not found' });
      if (row.status !== updates.status) return res.status(400).json({ error: 'Select a valid workflow status.' });
      applyUpdate();
    });
    return;
  }

  if (updates.status === undefined && updates.drop_reason !== undefined) {
    db.get('SELECT status FROM enquiries_register WHERE id = ?', [id], (err, row) => {
      if (err) {
        console.error('Error checking enquiry status:', err.message);
        return res.status(500).json({ error: 'Failed to update enquiry' });
      }
      if (!row) {
        return res.status(404).json({ error: 'Enquiry not found' });
      }
      if (!isDroppedStatus(row.status)) {
        return res.status(400).json({ error: 'Drop reason is only allowed when Workflow Status is Dropped' });
      }
      applyUpdate();
    });
    return;
  }

  applyUpdate();
});

// -------------------------------------------------------------
// DELETE /api/enquiries/:id - Delete an enquiry
// -------------------------------------------------------------
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM enquiries_register WHERE id = ?', [id], function(err) {
    if (err) {
      console.error('Error deleting enquiry:', err.message);
      return res.status(500).json({ error: 'Failed to delete enquiry' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('enquiry_deleted', { id: Number(id) });
    }
    res.json({ message: 'Enquiry deleted successfully', id: Number(id) });
  });
});

// =============================================================
// DEEP ERP INTERCONNECTION WORKFLOW ENDPOINTS
// =============================================================

// 1. CONVERT / LINK TO DESIGN TASK (Assigns to Designer Workstation)
router.post('/:id/assign-design-task', (req, res) => {
  const { id } = req.params;
  const { designer_id, designer_name, deadline_at, priority = 'medium', description } = req.body;

  if (!designer_id) {
    return res.status(400).json({ error: 'Designer is required to assign design task' });
  }

  db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (err, enquiry) => {
    if (err || !enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const taskTitle = `[${enquiry.department}] ${enquiry.project_name} - Concept Design`;
    const taskDesc = description || `Enquiry #${enquiry.sl_no} for client ${enquiry.client_name} (${enquiry.client_phone || 'No phone'}). Site: ${enquiry.site_location || 'N/A'}.\nRequirements: ${enquiry.remarks || 'Standard design and 2D/3D concept detailing'}`;

    // Create task in tasks table
    const insertTaskSql = `
      INSERT INTO tasks (
        user_id, title, description, priority, task_date, status, deadline_at
      ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `;

    db.run(insertTaskSql, [designer_id, taskTitle, taskDesc, priority.toLowerCase(), todayStr, deadline_at || null], function(taskErr) {
      if (taskErr) {
        console.error('Error creating design task from enquiry:', taskErr.message);
        return res.status(500).json({ error: 'Failed to create design task in workstation' });
      }

      const createdTaskId = this.lastID;

      // Update enquiry with designer, task link, and timestamp
      const updateEnquirySql = `
        UPDATE enquiries_register SET
          designer_id = ?,
          designer_name = ?,
          design_assigned_date = ?,
          status = 'Design - In Progress',
          drop_reason = NULL,
          linked_task_id = ?,
          linked_task_title = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      db.run(updateEnquirySql, [designer_id, designer_name || 'Assigned Designer', todayStr, createdTaskId, taskTitle, id], (uErr) => {
        db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (fErr, updatedEnquiry) => {
          const io = req.app.get('io');
          if (io) {
            io.emit('enquiry_updated', updatedEnquiry);
            io.emit('task_created', { taskId: createdTaskId, userId: designer_id });
          }
          res.json({
            message: 'Design task assigned successfully to designer workstation',
            taskId: createdTaskId,
            enquiry: updatedEnquiry
          });
        });
      });
    });
  });
});

// 2. CONVERT / LINK TO QUOTATION (Creates quote in accounts_quotations)
router.post('/:id/create-quotation', (req, res) => {
  const { id } = req.params;
  const { quotation_amount = 0, scope_of_work, prepared_by = 'Estimation Team' } = req.body;

  db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (err, enquiry) => {
    if (err || !enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const quoteNo = enquiry.quotation_number || `QT-${new Date().getFullYear()}-${String(enquiry.sl_no).padStart(3, '0')}`;

    const insertQuoteSql = `
      INSERT INTO accounts_quotations (
        quotation_no, client_name, client_phone, project_title, department,
        estimated_amount, status, quotation_date, prepared_by, scope_of_work, notes
      ) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)
    `;

    const scope = scope_of_work || enquiry.remarks || `${enquiry.department} fabrication and installation`;

    db.run(insertQuoteSql, [
      quoteNo,
      enquiry.client_name,
      enquiry.client_phone,
      enquiry.project_name,
      enquiry.department,
      quotation_amount,
      todayStr,
      prepared_by,
      scope,
      `Generated from Enquiry #${enquiry.sl_no}`
    ], function(quoteErr) {
      if (quoteErr) {
        console.error('Error generating quotation:', quoteErr.message);
        return res.status(500).json({ error: 'Failed to create quotation record' });
      }

      const createdQuoteId = this.lastID;

      // Update enquiry row
      const updateEnquirySql = `
        UPDATE enquiries_register SET
          is_quote_requested = 1,
          quote_done_date = ?,
          quotation_number = ?,
          quotation_amount = ?,
          status = 'Quotation - Pending',
          drop_reason = NULL,
          linked_quotation_id = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      db.run(updateEnquirySql, [todayStr, quoteNo, quotation_amount, createdQuoteId, id], (uErr) => {
        db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (fErr, updatedEnquiry) => {
          const io = req.app.get('io');
          if (io) {
            io.emit('enquiry_updated', updatedEnquiry);
          }
          res.json({
            message: 'Quotation generated successfully',
            quotation_number: quoteNo,
            quotation_id: createdQuoteId,
            enquiry: updatedEnquiry
          });
        });
      });
    });
  });
});

// 3. CONFIRM WORK & ISSUE JOB CARD (Creates work confirmed record in accounts_work_confirmed)
router.post('/:id/confirm-job-card', (req, res) => {
  const { id } = req.params;
  const {
    job_card_no,
    advance_received = 0,
    quotation_amount,
    production_status = 'Confirmed',
    created_by_name = 'Management'
  } = req.body;

  db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (err, enquiry) => {
    if (err || !enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const finalJobCardNo = job_card_no || enquiry.job_card_no || `JC-${new Date().getFullYear()}-${String(enquiry.sl_no).padStart(3, '0')}`;
    const quoteAmt = quotation_amount !== undefined ? Number(quotation_amount) : (enquiry.quotation_amount || 0);
    const advAmt = Number(advance_received) || 0;
    const balanceAmt = Math.max(0, quoteAmt - advAmt);

    // Insert into accounts_work_confirmed
    const insertWorkSql = `
      INSERT INTO accounts_work_confirmed (
        project_name, client_name, client_phone, project_category,
        confirmed_design_info, confirmed_quotation_no, quotation_amount,
        advance_received, balance_amount, billing_status, designer_assigned,
        production_status, job_card_no, job_card_date, created_by_name, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const billingStatus = advAmt >= quoteAmt && quoteAmt > 0 ? 'fully_paid' : (advAmt > 0 ? 'advance_paid' : 'advance_pending');

    db.run(insertWorkSql, [
      enquiry.project_name,
      enquiry.client_name,
      enquiry.client_phone,
      enquiry.department,
      enquiry.remarks || 'Design approved by client',
      enquiry.quotation_number || 'N/A',
      quoteAmt,
      advAmt,
      balanceAmt,
      billingStatus,
      enquiry.designer_name || 'Design Team',
      production_status,
      finalJobCardNo,
      todayStr,
      created_by_name,
      `Confirmed from Enquiry #${enquiry.sl_no}`
    ], function(workErr) {
      if (workErr) {
        console.error('Error confirming work & job card:', workErr.message);
        return res.status(500).json({ error: 'Failed to create confirmed work record' });
      }

      const createdWorkId = this.lastID;

      // Update enquiry
      const updateEnquirySql = `
        UPDATE enquiries_register SET
          job_card_no = ?,
          job_card_date = ?,
          status = 'Quote - Confirmed',
          drop_reason = NULL,
          execution_advance_status = ?,
          execution_advance_amount = ?,
          final_balance_amount = ?,
          linked_work_confirmed_id = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      db.run(updateEnquirySql, [
        finalJobCardNo,
        todayStr,
        advAmt > 0 ? 'Received (50-60%)' : 'Pending',
        advAmt,
        balanceAmt,
        createdWorkId,
        id
      ], (uErr) => {
        db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (fErr, updatedEnquiry) => {
          const io = req.app.get('io');
          if (io) {
            io.emit('enquiry_updated', updatedEnquiry);
          }
          res.json({
            message: 'Project confirmed and Job Card issued successfully',
            job_card_no: finalJobCardNo,
            work_confirmed_id: createdWorkId,
            enquiry: updatedEnquiry
          });
        });
      });
    });
  });
});

// 4. SCHEDULE SITE VISIT (Posts to company_schedules)
router.post('/:id/schedule-site-visit', (req, res) => {
  const { id } = req.params;
  const { visit_date, visit_time = '10:00 AM', supervisor_id, supervisor_name, notes } = req.body;

  if (!visit_date) {
    return res.status(400).json({ error: 'Visit date is required' });
  }

  db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (err, enquiry) => {
    if (err || !enquiry) {
      return res.status(404).json({ error: 'Enquiry not found' });
    }

    const title = `Site Measurement & Inspection: ${enquiry.project_name}`;
    const desc = notes || `Client: ${enquiry.client_name} (${enquiry.client_phone || 'No phone'})\nLocation: ${enquiry.site_location || 'N/A'}\nEnquiry #${enquiry.sl_no} (${enquiry.department})`;

    const insertScheduleSql = `
      INSERT INTO company_schedules (
        user_id, schedule_date, start_time, title, description, schedule_type, priority, status, location
      ) VALUES (?, ?, ?, ?, ?, 'site_visit', 'high', 'scheduled', ?)
    `;

    const assignedUserId = supervisor_id || 19; // Default to Director / Executive if not specified

    db.run(insertScheduleSql, [assignedUserId, visit_date, visit_time, title, desc, enquiry.site_location || 'Site'], (schErr) => {
      if (schErr) {
        console.error('Error scheduling site visit:', schErr.message);
        return res.status(500).json({ error: 'Failed to record site schedule' });
      }

      // Update enquiry
      const updateEnquirySql = `
        UPDATE enquiries_register SET
          site_visit_date = ?,
          site_supervisor_id = ?,
          site_supervisor_name = ?,
          status = 'Reccee',
          drop_reason = NULL,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      db.run(updateEnquirySql, [visit_date, supervisor_id || null, supervisor_name || null, id], (uErr) => {
        db.get('SELECT * FROM enquiries_register WHERE id = ?', [id], (fErr, updatedEnquiry) => {
          const io = req.app.get('io');
          if (io) {
            io.emit('enquiry_updated', updatedEnquiry);
          }
          res.json({
            message: 'Site visit scheduled and synchronized with Company Calendar',
            enquiry: updatedEnquiry
          });
        });
      });
    });
  });
});

const { requireDispatchSession } = require('./auth');
const gateway = require('../services/localWhatsAppService');
const { cleanPhoneNumber } = require('../services/whatsappService');
const pendingMessages = new Set();
const feedbackOrigin = 'https://avora-feedback.interext-avora.workers.dev';

router.get('/feedback-photo-status', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ available: Boolean(process.env.FEEDBACK_PHOTO_TOKEN) });
});

async function addFeedbackPhoto(message, photo) {
  const url = new URL(message);
  if (url.origin !== feedbackOrigin || url.pathname !== '/' || url.search || url.username || url.password) {
    throw new Error('Invalid feedback link.');
  }
  const token = process.env.FEEDBACK_PHOTO_TOKEN;
  if (!token) throw new Error('Work photo sharing is unavailable.');
  const response = await fetch(feedbackOrigin + '/api/feedback-photos', {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'text/plain' },
    body: photo,
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('Could not upload the work photo.');
  const { id } = await response.json();
  if (!/^[a-f0-9-]{36}$/.test(id || '')) throw new Error('Invalid work photo reference.');
  const fields = new URLSearchParams(url.hash.slice(1));
  fields.set('photo', id);
  url.hash = fields.toString();
  return url.href;
}

router.post('/:id/send-whatsapp', requireDispatchSession, (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 4096 || !/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: 'Choose an enquiry and enter a message of up to 4096 characters.' });
  }
  const photo = req.body.photo;
  if (photo !== undefined && (req.body.feedback !== true || typeof photo !== 'string' ||
      photo.length > 860000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
    return res.status(400).json({ error: 'Choose a valid work photo for the feedback link.' });
  }
  const sql = `SELECT e.department, e.client_phone, e.status AS enquiry_status, u.id, u.name, u.role, u.status
               FROM enquiries_register e JOIN users u ON u.id = ? WHERE e.id = ?`;
  db.get(sql, [req.dispatchUserId, req.params.id], async (err, row) => {
    if (err) return res.status(500).json({ error: 'Could not check the enquiry.' });
    if (!row) return res.status(404).json({ error: 'Enquiry or user unavailable.' });
    const access = resolveDivisionPermissions(row.id, row.role, row.name);
    if (row.role === 'employee' || Number(row.id) === 88 || /sreeja/i.test(row.name) ||
        /^(inactive|disabled|blocked)$/i.test(row.status) ||
        (access.isRestricted && !access.allowedDepartments.includes(row.department))) {
      return res.status(403).json({ error: 'You do not have access to this enquiry.' });
    }
    if (req.body.feedback === true && !feedbackEligible(row.enquiry_status)) {
      return res.status(409).json({ error: 'Feedback requests are only available for completed enquiries.' });
    }
    const phone = cleanPhoneNumber(row.client_phone);
    if (!/^[+\d ()-]+$/.test(row.client_phone || '') || !/^[1-9]\d{9,14}$/.test(phone)) {
      return res.status(400).json({ error: 'Save one valid WhatsApp number on this enquiry.' });
    }
    if (req.body.phone !== row.client_phone) {
      return res.status(409).json({ error: 'The client number changed. Reopen the enquiry.' });
    }
    const status = gateway.getLocalWhatsAppStatus();
    if (!status.connected || !status.user?.jid || status.user.jid !== req.body.sender) {
      return res.status(409).json({ error: 'Check the linked WhatsApp account and try again.' });
    }
    const key = phone + ':' + message;
    if (pendingMessages.has(key)) return res.status(409).json({ error: 'This message is already sending or was just sent.' });
    pendingMessages.add(key);
    let outgoing = message;
    if (photo) {
      try {
        outgoing = await addFeedbackPhoto(message, photo);
      } catch {
        pendingMessages.delete(key);
        return res.status(502).json({ error: 'The work photo could not be uploaded. Retry or remove it to send the link.' });
      }
    }
    try {
      const result = await gateway.sendLocalWhatsAppMessage(phone, outgoing);
      if (!result.automated) {
        pendingMessages.delete(key);
        return res.status(502).json({ error: 'WhatsApp could not confirm sending. Check the chat before retrying.' });
      }
      setTimeout(() => pendingMessages.delete(key), 45000).unref();
      return res.json({ success: true, messageId: result.messageId });
    } catch {
      pendingMessages.delete(key);
      return res.status(502).json({ error: 'Check the WhatsApp chat before retrying.' });
    }
  });
});

module.exports = router;
