const express = require('express');
const router = express.Router();
const db = require('../database');

// GET all work reports with filters
router.get('/', (req, res) => {
  const { userId, allocatedById, status, targetDate, department } = req.query;

  let query = `
    SELECT 
      r.*,
      u.name as employee_name,
      u.role as employee_role,
      u.specialization as employee_specialization,
      u.department as employee_department,
      u.phone as employee_phone,
      u.email as employee_email
    FROM employee_work_reports r
    LEFT JOIN users u ON r.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (userId) {
    query += " AND r.user_id = ?";
    params.push(userId);
  }
  if (allocatedById) {
    query += " AND r.allocated_by_id = ?";
    params.push(allocatedById);
  }
  if (status) {
    query += " AND r.status = ?";
    params.push(status);
  }
  if (targetDate) {
    query += " AND r.target_date = ?";
    params.push(targetDate);
  }
  if (department) {
    query += " AND (r.department = ? OR u.department = ?)";
    params.push(department, department);
  }

  query += " ORDER BY r.created_at DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// GET work reports summary statistics
router.get('/summary', (req, res) => {
  const query = `
    SELECT 
      user_id,
      COUNT(*) as total_allocated,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count,
      SUM(CASE WHEN status = 'reported' OR status = 'completed' THEN 1 ELSE 0 END) as completed_count,
      SUM(COALESCE(hours_spent, 0)) as total_hours_spent,
      MAX(report_submission_time) as last_report_time
    FROM employee_work_reports
    GROUP BY user_id
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// GET single work report by ID
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT 
      r.*,
      u.name as employee_name,
      u.role as employee_role,
      u.specialization as employee_specialization,
      u.department as employee_department,
      u.phone as employee_phone
    FROM employee_work_reports r
    LEFT JOIN users u ON r.user_id = u.id
    WHERE r.id = ?
  `;

  db.get(query, [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Work report not found' });
    res.json(row);
  });
});

// POST allocate a new work report task
router.post('/', (req, res) => {
  const {
    user_id,
    allocated_by_id,
    allocated_by_name,
    title,
    description = '',
    department = '',
    category = 'daily_work',
    priority = 'medium',
    target_date = new Date().toISOString().split('T')[0],
    shift = 'Day Shift',
    status = 'pending',
    reporting_flow_data = null
  } = req.body;

  if (!user_id || !title) {
    return res.status(400).json({ error: 'Employee (user_id) and work title are required' });
  }

  const query = `
    INSERT INTO employee_work_reports (
      user_id, allocated_by_id, allocated_by_name, title, description,
      department, category, priority, target_date, shift, status, reporting_flow_data
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    user_id,
    allocated_by_id || null,
    allocated_by_name || 'Management',
    title.trim(),
    description.trim(),
    department.trim(),
    category,
    priority,
    target_date,
    shift,
    status,
    reporting_flow_data ? JSON.stringify(reporting_flow_data) : null
  ];

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const insertedId = this.lastID;
    db.get(`
      SELECT r.*, u.name as employee_name, u.role as employee_role, u.specialization as employee_specialization
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `, [insertedId], (err, newRecord) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_allocated', newRecord);
      }

      res.status(201).json(newRecord);
    });
  });
});

// PUT submit work report by employee
router.put('/:id/report', (req, res) => {
  const { id } = req.params;
  const {
    report_summary,
    report_details,
    hours_spent = 0,
    materials_used = '',
    obstacles_remarks = '',
    report_status = 'completed_full',
    progress_percent = 100
  } = req.body;

  const now = new Date().toISOString();
  const finalStatus = (Number(progress_percent) >= 100 || report_status === 'completed_full') 
    ? 'reported' 
    : 'in_progress';

  const query = `
    UPDATE employee_work_reports
    SET 
      report_summary = ?,
      report_details = ?,
      hours_spent = ?,
      materials_used = ?,
      obstacles_remarks = ?,
      report_status = ?,
      progress_percent = ?,
      status = ?,
      report_submission_time = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    report_summary || '',
    report_details || '',
    hours_spent,
    materials_used,
    obstacles_remarks,
    report_status,
    progress_percent,
    finalStatus,
    now,
    id
  ];

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    db.get(`
      SELECT r.*, u.name as employee_name, u.specialization as employee_specialization
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `, [id], (err, updated) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_submitted', updated);
      }

      res.json(updated);
    });
  });
});

// PUT update work report details / review
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    priority,
    target_date,
    shift,
    status,
    progress_percent,
    review_notes,
    current_reviewer_id,
    current_reviewer_name,
    current_reporting_stage
  } = req.body;

  const query = `
    UPDATE employee_work_reports
    SET 
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      priority = COALESCE(?, priority),
      target_date = COALESCE(?, target_date),
      shift = COALESCE(?, shift),
      status = COALESCE(?, status),
      progress_percent = COALESCE(?, progress_percent),
      review_notes = COALESCE(?, review_notes),
      current_reviewer_id = COALESCE(?, current_reviewer_id),
      current_reviewer_name = COALESCE(?, current_reviewer_name),
      current_reporting_stage = COALESCE(?, current_reporting_stage),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    title, description, priority, target_date, shift, status,
    progress_percent, review_notes, current_reviewer_id, current_reviewer_name,
    current_reporting_stage, id
  ];

  db.run(query, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get(`SELECT * FROM employee_work_reports WHERE id = ?`, [id], (err, updated) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_updated', updated);
      }

      res.json(updated);
    });
  });
});

// DELETE work report allocation
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM employee_work_reports WHERE id = ?", [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) {
      io.emit('work_report_deleted', { id: Number(id) });
    }

    res.json({ success: true, deletedId: Number(id) });
  });
});

module.exports = router;
