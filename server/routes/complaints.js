const express = require('express');
const router = express.Router();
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

/**
 * Role & Category Permission Helper:
 * - Shinod N T (id 33): Strictly Signage only
 * - Pratheesh K S (id 21): Strictly Interior and Exterior only
 * - Manoj P M (Director, id 19), Anish Kumar (id 25), Front Office (id 16, 17), Developer: All categories
 */
function resolveCategoryPermissions(userId, userRole, userName) {
  const numId = Number(userId || 0);
  const name = String(userName || '').toLowerCase();
  const role = String(userRole || '').toLowerCase();

  // 1. Shinod N T -> Signage only
  if (numId === 33 || name.includes('shinod')) {
    return {
      isRestricted: true,
      allowedCategories: ['Signage'],
      canSeeAll: false,
      roleTitle: 'Project Head - Signage'
    };
  }

  // 2. Pratheesh K S -> Interior & Exterior only
  if (numId === 21 || name.includes('pratheesh')) {
    return {
      isRestricted: true,
      allowedCategories: ['Interior', 'Exterior'],
      canSeeAll: false,
      roleTitle: 'Project Head - Interior & Exterior'
    };
  }

  // 3. Full Access: Manoj P M, Anish Kumar, Sreelakshmi R, Neethu Vijayan, Developer
  return {
    isRestricted: false,
    allowedCategories: null, // Full access to all categories
    canSeeAll: true,
    roleTitle: role === 'director' ? 'Managing Director' : (name.includes('anish') ? 'General Manager' : 'Front Office / Management')
  };
}

// GET all complaints with role enforcement and filters
router.get('/', (req, res) => {
  const { userId, userRole, userName, status, category, search, fromDate, toDate } = req.query;
  const permission = resolveCategoryPermissions(userId, userRole, userName);

  let query = `
    SELECT 
      c.*,
      t.title as linked_task_name,
      t.status as linked_task_status,
      t.priority as linked_task_priority,
      t.task_date as linked_task_date
    FROM complaints_register c
    LEFT JOIN tasks t ON c.linked_task_id = t.id
    WHERE 1=1
  `;
  const params = [];

  // Enforce Category Restrictions strictly
  if (permission.isRestricted) {
    if (permission.allowedCategories.length === 1) {
      query += ` AND c.category = ?`;
      params.push(permission.allowedCategories[0]);
    } else {
      const placeholders = permission.allowedCategories.map(() => '?').join(',');
      query += ` AND c.category IN (${placeholders})`;
      params.push(...permission.allowedCategories);
    }
  } else if (category && category !== 'all' && category !== 'All') {
    if (category === 'Custom' || category === 'custom' || category === 'Custom Dept') {
      query += ` AND c.category NOT IN ('Signage', 'Interior', 'Exterior')`;
    } else {
      query += ` AND c.category = ?`;
      params.push(category);
    }
  }

  // Status Filter
  if (status && status !== 'all' && status !== 'All') {
    if (status === 'delayed' || status === 'Delayed') {
      // Overdue/delayed complaints: either status is explicitly delayed or pending with delayed_date < current date
      query += ` AND (c.status = 'delayed' OR (c.status != 'rectified' AND c.delayed_date IS NOT NULL AND c.delayed_date < DATE('now', 'localtime')))`;
    } else if (status === 'pending' || status === 'Pending') {
      query += ` AND (c.status = 'pending' OR c.status = 'in_progress' OR c.status = 'delayed')`;
    } else if (status === 'rectified' || status === 'Rectified') {
      query += ` AND c.status = 'rectified'`;
    } else {
      query += ` AND c.status = ?`;
      params.push(status);
    }
  }

  // Date Range Filter (Complaint Date)
  if (fromDate) {
    query += ` AND c.complaint_date >= ?`;
    params.push(fromDate);
  }
  if (toDate) {
    query += ` AND c.complaint_date <= ?`;
    params.push(toDate);
  }

  // Search Filter (Client Name, Complaint Details, Rectified By, Bill Reference, etc.)
  if (search && search.trim() !== '') {
    const s = `%${search.trim()}%`;
    query += ` AND (c.client_name LIKE ? OR c.complaint_details LIKE ? OR c.rectified_by LIKE ? OR c.bill_reference LIKE ? OR c.warranty_details LIKE ? OR c.category LIKE ? OR CAST(c.sl_no AS TEXT) LIKE ?)`;
    params.push(s, s, s, s, s, s, s);
  }

  query += ` ORDER BY c.sl_no DESC, c.complaint_date DESC`;

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Error fetching complaints:', err);
      return res.status(500).json({ error: 'Failed to fetch complaints register' });
    }
    
    // Compute dynamic overdue status flag if date has passed
    const today = new Date().toISOString().split('T')[0];
    const enriched = (rows || []).map(r => {
      const isOverdue = r.status !== 'rectified' && r.delayed_date && r.delayed_date < today;
      return {
        ...r,
        is_overdue: Boolean(isOverdue),
        computed_status: r.status === 'rectified' ? 'rectified' : (isOverdue ? 'delayed' : r.status)
      };
    });

    res.json(enriched);
  });
});

// GET complaints summary statistics (scoped by role)
router.get('/summary', (req, res) => {
  const { userId, userRole, userName } = req.query;
  const permission = resolveCategoryPermissions(userId, userRole, userName);

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (permission.isRestricted) {
    if (permission.allowedCategories.length === 1) {
      whereClause += ` AND category = ?`;
      params.push(permission.allowedCategories[0]);
    } else {
      const placeholders = permission.allowedCategories.map(() => '?').join(',');
      whereClause += ` AND category IN (${placeholders})`;
      params.push(...permission.allowedCategories);
    }
  }

  const query = `
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status != 'rectified' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status = 'rectified' THEN 1 ELSE 0 END) as rectified,
      SUM(CASE WHEN status != 'rectified' AND delayed_date IS NOT NULL AND delayed_date < DATE('now', 'localtime') THEN 1 ELSE 0 END) as delayed,
      SUM(CASE WHEN category = 'Signage' THEN 1 ELSE 0 END) as count_signage,
      SUM(CASE WHEN category = 'Interior' THEN 1 ELSE 0 END) as count_interior,
      SUM(CASE WHEN category = 'Exterior' THEN 1 ELSE 0 END) as count_exterior,
      SUM(CASE WHEN category NOT IN ('Signage', 'Interior', 'Exterior') THEN 1 ELSE 0 END) as count_custom,
      SUM(COALESCE(bill_amount, 0)) as total_bill_amount
    FROM complaints_register
    ${whereClause}
  `;

  db.get(query, params, (err, row) => {
    if (err) {
      console.error('Error fetching complaints summary:', err);
      return res.status(500).json({ error: 'Failed to fetch complaints summary' });
    }
    res.json({
      permission,
      total: row?.total || 0,
      pending: row?.pending || 0,
      rectified: row?.rectified || 0,
      delayed: row?.delayed || 0,
      total_bill_amount: row?.total_bill_amount || 0,
      categoryCounts: {
        Signage: row?.count_signage || 0,
        Interior: row?.count_interior || 0,
        Exterior: row?.count_exterior || 0,
        Custom: row?.count_custom || 0
      }
    });
  });
});

// GET tasks for search/link integration
router.get('/tasks-search', (req, res) => {
  const { q } = req.query;
  let query = `
    SELECT t.id, t.title, t.task_date, t.status, t.priority, u.name as assigned_to
    FROM tasks t
    LEFT JOIN users u ON t.user_id = u.id
    WHERE 1=1
  `;
  const params = [];
  if (q && q.trim()) {
    query += ` AND (t.title LIKE ? OR t.description LIKE ? OR u.name LIKE ?)`;
    const searchParam = `%${q.trim()}%`;
    params.push(searchParam, searchParam, searchParam);
  }
  query += ` ORDER BY t.id DESC LIMIT 25`;

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to search tasks' });
    }
    res.json(rows || []);
  });
});

// POST create new complaint
router.post('/', (req, res) => {
  const {
    sl_no: custom_sl,
    complaint_date,
    client_name,
    client_phone,
    category,
    complaint_details,
    delayed_date,
    rectified_date,
    rectified_by,
    billing_warranty_type,
    bill_amount,
    bill_reference,
    warranty_details,
    status,
    linked_task_id,
    linked_task_title,
    assigned_to_id,
    assigned_to_name,
    created_by_id,
    created_by_name,
    resolution_notes,
    priority
  } = req.body;

  const finalClientName = (client_name && String(client_name).trim()) || 'New Client';
  const finalCategory = (category && String(category).trim()) || 'Signage';
  const finalDetails = complaint_details !== undefined && complaint_details !== null ? String(complaint_details).trim() : '';

  // Get next sequential SL.No
  db.get('SELECT COALESCE(MAX(sl_no), 0) + 1 AS next_sl FROM complaints_register', [], (err, row) => {
    if (err) {
      console.error('Error getting next sl_no:', err);
      return res.status(500).json({ error: 'Failed to generate SL.No' });
    }
    const sl_no = custom_sl || (row ? row.next_sl : 1);
    const finalDate = complaint_date || new Date().toISOString().split('T')[0];
    const initialStatus = status || (rectified_date ? 'rectified' : 'pending');

    const insertComplaint = (finalTaskId, finalTaskTitle) => {
      const sql = `
        INSERT INTO complaints_register (
          sl_no, complaint_date, client_name, client_phone, category,
          complaint_details, delayed_date, rectified_date, rectified_by, billing_warranty_type,
          bill_amount, bill_reference, warranty_details, status,
          linked_task_id, linked_task_title, assigned_to_id, assigned_to_name,
          created_by_id, created_by_name, resolution_notes, priority
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        sl_no,
        finalDate,
        finalClientName,
        client_phone || '',
        finalCategory,
        finalDetails,
        delayed_date || null,
        rectified_date || null,
        rectified_by || '',
        billing_warranty_type || 'Under Assessment',
        Number(bill_amount) || 0,
        bill_reference || '',
        warranty_details || '',
        initialStatus,
        finalTaskId || null,
        finalTaskTitle || '',
        assigned_to_id || null,
        assigned_to_name || '',
        created_by_id || null,
        created_by_name || 'Front Office',
        resolution_notes || '',
        priority || 'Medium'
      ];

      db.run(sql, params, function (insertErr) {
        if (insertErr) {
          console.error('Error inserting complaint:', insertErr);
          return res.status(500).json({ error: 'Failed to create complaint record' });
        }
        const newId = this.lastID;
        db.get('SELECT * FROM complaints_register WHERE id = ?', [newId], (fetchErr, newRow) => {
          try {
            const io = req.app.get('io');
            if (io) io.emit('complaints_updated', { action: 'create', id: newId });
          } catch (e) {}
          if (fetchErr) return res.status(201).json({ id: newId, sl_no });
          res.status(201).json(newRow);
        });
      });
    };

    insertComplaint(linked_task_id, linked_task_title);
  });
});

// PUT update existing complaint (safe dynamic field update)
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const updates = [];
  const params = [];

  const fields = [
    'complaint_date',
    'client_name',
    'client_phone',
    'category',
    'complaint_details',
    'delayed_date',
    'rectified_date',
    'rectified_by',
    'billing_warranty_type',
    'bill_amount',
    'bill_reference',
    'warranty_details',
    'status',
    'linked_task_id',
    'linked_task_title',
    'assigned_to_id',
    'assigned_to_name',
    'resolution_notes',
    'priority'
  ];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      let val = req.body[f];
      if (val === '' && (f === 'delayed_date' || f === 'rectified_date' || f === 'linked_task_id')) {
        val = null;
      }
      if (f === 'bill_amount' && val !== null) {
        val = Number(val) || 0;
      }
      params.push(val);
    }
  });

  // If status is rectified and rectified_date is not set, auto-set today
  if (req.body.status === 'rectified' && req.body.rectified_date === undefined) {
    updates.push(`rectified_date = COALESCE(rectified_date, DATE('now', 'localtime'))`);
  }

  if (updates.length === 0) {
    return db.get('SELECT * FROM complaints_register WHERE id = ?', [id], (err, row) => res.json(row));
  }

  updates.push(`updated_at = CURRENT_TIMESTAMP`);
  params.push(id);

  const sql = `UPDATE complaints_register SET ${updates.join(', ')} WHERE id = ?`;
  db.run(sql, params, function (err) {
    if (err) {
      console.error('Error updating complaint:', err);
      return res.status(500).json({ error: 'Failed to update complaint' });
    }
    db.get('SELECT * FROM complaints_register WHERE id = ?', [id], (fetchErr, row) => {
      try {
        const io = req.app.get('io');
        if (io) io.emit('complaints_updated', { action: 'update', id });
      } catch (e) {}
      if (fetchErr) return res.status(500).json({ error: 'Failed to fetch updated complaint' });
      res.json(row);
    });
  });
});

// PATCH link / unlink task directly
router.patch('/:id/link-task', (req, res) => {
  const { id } = req.params;
  const { linked_task_id, linked_task_title } = req.body;
  const sql = `
    UPDATE complaints_register SET
      linked_task_id = ?,
      linked_task_title = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  db.run(sql, [linked_task_id || null, linked_task_title || '', id], function (err) {
    if (err) {
      console.error('Error linking task:', err);
      return res.status(500).json({ error: 'Failed to link task' });
    }
    db.get('SELECT * FROM complaints_register WHERE id = ?', [id], (fetchErr, row) => {
      try {
        const io = req.app.get('io');
        if (io) io.emit('complaints_updated', { action: 'link-task', id });
      } catch (e) {}
      if (fetchErr) return res.status(500).json({ error: 'Failed to fetch updated complaint' });
      res.json(row);
    });
  });
});

// PATCH quick rectify endpoint
router.patch('/:id/rectify', (req, res) => {
  const { id } = req.params;
  const { rectified_date, resolution_notes, rectified_by } = req.body;
  const finalDate = rectified_date || new Date().toISOString().split('T')[0];

  const sql = `
    UPDATE complaints_register SET
      status = 'rectified',
      rectified_date = ?,
      rectified_by = COALESCE(?, rectified_by),
      resolution_notes = COALESCE(?, resolution_notes),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(sql, [finalDate, rectified_by || null, resolution_notes || 'Rectification verified & completed', id], function (err) {
    if (err) {
      console.error('Error marking complaint rectified:', err);
      return res.status(500).json({ error: 'Failed to mark as rectified' });
    }
    db.get('SELECT * FROM complaints_register WHERE id = ?', [id], (fetchErr, row) => {
      try {
        const io = req.app.get('io');
        if (io) io.emit('complaints_updated', { action: 'rectify', id });
      } catch (e) {}
      if (fetchErr) return res.status(500).json({ error: 'Failed to fetch updated complaint' });
      res.json(row);
    });
  });
});

// PATCH quick billing / warranty update
router.patch('/:id/billing', (req, res) => {
  const { id } = req.params;
  const { billing_warranty_type, bill_amount, bill_reference, warranty_details } = req.body;

  const sql = `
    UPDATE complaints_register SET
      billing_warranty_type = COALESCE(?, billing_warranty_type),
      bill_amount = COALESCE(?, bill_amount),
      bill_reference = COALESCE(?, bill_reference),
      warranty_details = COALESCE(?, warranty_details),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(sql, [billing_warranty_type, Number(bill_amount) || 0, bill_reference, warranty_details, id], function (err) {
    if (err) {
      console.error('Error updating billing details:', err);
      return res.status(500).json({ error: 'Failed to update billing details' });
    }
    db.get('SELECT * FROM complaints_register WHERE id = ?', [id], (fetchErr, row) => {
      try {
        const io = req.app.get('io');
        if (io) io.emit('complaints_updated', { action: 'billing', id });
      } catch (e) {}
      if (fetchErr) return res.status(500).json({ error: 'Failed to fetch updated complaint' });
      res.json(row);
    });
  });
});

// DELETE complaint
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM complaints_register WHERE id = ?', [id], function (err) {
    if (err) {
      console.error('Error deleting complaint:', err);
      return res.status(500).json({ error: 'Failed to delete complaint' });
    }
    
    // Automatically re-sequence remaining complaints sequentially so SL numbers stay clean (1, 2, 3...)
    db.all('SELECT id FROM complaints_register ORDER BY id ASC', [], (fetchErr, rows) => {
      if (!fetchErr && Array.isArray(rows) && rows.length > 0) {
        rows.forEach((r, idx) => {
          db.run('UPDATE complaints_register SET sl_no = ? WHERE id = ?', [idx + 1, r.id]);
        });
      }
    });

    try {
      const io = req.app.get('io');
      if (io) io.emit('complaints_updated', { action: 'delete', id });
    } catch (e) {}
    res.json({ success: true, deletedId: id });
  });
});

module.exports = router;
