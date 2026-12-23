const express = require('express');
const router = express.Router();
const db = require('../database');
const workflowOptions = require('../../client/src/workflowStatuses.json');
const workflowValues = new Set(workflowOptions.map(option => option.value));
const feedbackEligible = status => ['completed', 'feedback - pending', 'feedback - completed'].includes(String(status || '').trim().toLowerCase());

// Deployment uses the restored schema and explicit migrations only.
if (process.env.REQUIRE_POSTGRES !== 'true') require('../legacy/enquiries');

if (process.env.REQUIRE_POSTGRES !== 'true' && !process.env.DATABASE_URL) require('../migrations/sqliteWorkflow')(db);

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
