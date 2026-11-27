const express = require('express');
const router = express.Router();
const db = require('../database');

// Helper to get formatted IST date string
function getTodayIST() {
  const now = new Date();
  const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
  const ist = new Date(utc + (3600000 * 5.5));
  return ist.toISOString().split('T')[0];
}

// 1. GET /api/schedules/users - All company staff for schedule calendar assignment & filtering
router.get('/users', (req, res) => {
  const query = `
    SELECT 
      id, name, email, role, specialization, department, status
    FROM users 
    WHERE status != 'inactive' OR status IS NULL
    ORDER BY 
      CASE 
        WHEN role = 'director' THEN 1
        WHEN role = 'management' THEN 2
        WHEN role = 'manager' THEN 3
        WHEN role = 'designer' THEN 4
        WHEN role = 'accounts' OR role = 'accountant' THEN 5
        ELSE 6
      END,
      name ASC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// Helper to match roles across broader company departments
function buildRoleCondition(role, alias = 'u') {
  if (!role || role === 'all') return null;
  const r = role.toLowerCase().trim();
  if (r === 'signage' || r === 'designer_signage' || r === 'signage_designers') {
    return `(${alias}.role = 'designer' AND (${alias}.department = 'Signage' OR ${alias}.specialization LIKE '%Signage%'))`;
  }
  if (r === 'interior_exterior' || r === 'designer_interior_exterior' || r === 'interior' || r === 'interior_and_exterior_designers') {
    return `(${alias}.role = 'designer' AND (${alias}.department LIKE '%Interior%' OR ${alias}.specialization LIKE '%Interior%'))`;
  }
  if (r === 'designer' || r === 'design') {
    return `${alias}.role = 'designer'`;
  }
  if (r === 'management' || r === 'manager' || r === 'director') {
    return `${alias}.role IN ('director', 'management', 'manager', 'developer')`;
  }
  if (r === 'accounts' || r === 'accountant') {
    return `(${alias}.role IN ('accounts', 'accountant') OR ${alias}.department LIKE '%Account%' OR ${alias}.department LIKE '%Finance%' OR ${alias}.department LIKE '%Office Admin%' OR ${alias}.specialization LIKE '%Account%' OR ${alias}.specialization LIKE '%Office Manager%' OR ${alias}.specialization LIKE '%Finance%' OR ${alias}.id IN (29, 30, 31, 32, 88))`;
  }
  if (r === 'employee' || r === 'operations' || r === 'workshop' || r === 'fleet') {
    return `(${alias}.role = 'employee' OR ${alias}.role NOT IN ('designer', 'director', 'management', 'manager', 'developer', 'accounts', 'accountant'))`;
  }
  return `${alias}.role = '${role.replace(/'/g, "''")}'`;
}

// 2. GET /api/schedules - Query company schedules and linked tasks by month/date/user
router.get('/', (req, res) => {
  const { month, date, start_date, end_date, user_id, role, search } = req.query;

  let scheduleWhere = ['1=1'];
  let scheduleParams = [];

  let taskWhere = ['1=1'];
  let taskParams = [];

  let accountsTaskWhere = ['1=1'];
  let accountsTaskParams = [];

  if (date) {
    scheduleWhere.push('cs.schedule_date = ?');
    scheduleParams.push(date);
    taskWhere.push('t.task_date = ?');
    taskParams.push(date);
    accountsTaskWhere.push('adt.task_date = ?');
    accountsTaskParams.push(date);
  } else if (month) {
    // month is 'YYYY-MM'
    scheduleWhere.push('cs.schedule_date LIKE ?');
    scheduleParams.push(`${month}%`);
    taskWhere.push('t.task_date LIKE ?');
    taskParams.push(`${month}%`);
    accountsTaskWhere.push('adt.task_date LIKE ?');
    accountsTaskParams.push(`${month}%`);
  } else if (start_date && end_date) {
    scheduleWhere.push('cs.schedule_date BETWEEN ? AND ?');
    scheduleParams.push(start_date, end_date);
    taskWhere.push('t.task_date BETWEEN ? AND ?');
    taskParams.push(start_date, end_date);
    accountsTaskWhere.push('adt.task_date BETWEEN ? AND ?');
    accountsTaskParams.push(start_date, end_date);
  }

  if (user_id && user_id !== 'all') {
    scheduleWhere.push('cs.user_id = ?');
    scheduleParams.push(user_id);
    taskWhere.push('t.user_id = ?');
    taskParams.push(user_id);
    accountsTaskWhere.push('adt.user_id = ?');
    accountsTaskParams.push(user_id);
  }

  if (role && role !== 'all') {
    const roleClause = buildRoleCondition(role, 'u');
    if (roleClause) {
      scheduleWhere.push(roleClause);
      taskWhere.push(roleClause);
      accountsTaskWhere.push(roleClause);
    }
  }

  if (search) {
    const sTerm = `%${search}%`;
    scheduleWhere.push('(cs.title LIKE ? OR cs.description LIKE ? OR u.name LIKE ?)');
    scheduleParams.push(sTerm, sTerm, sTerm);
    taskWhere.push('(t.title LIKE ? OR t.description LIKE ? OR u.name LIKE ?)');
    taskParams.push(sTerm, sTerm, sTerm);
    accountsTaskWhere.push('(adt.title LIKE ? OR adt.description LIKE ? OR u.name LIKE ?)');
    accountsTaskParams.push(sTerm, sTerm, sTerm);
  }

  // Fetch from company_schedules
  const scheduleSql = `
    SELECT 
      cs.id,
      'schedule' AS source,
      cs.id AS schedule_id,
      cs.task_id AS task_id,
      cs.user_id,
      u.name AS user_name,
      u.role AS user_role,
      u.specialization AS user_specialization,
      u.department AS user_department,
      cs.schedule_date,
      cs.start_time,
      cs.end_time,
      cs.title,
      cs.description,
      cs.schedule_type,
      cs.priority,
      cs.status,
      cs.location,
      cs.shift_name,
      cs.notes,
      cs.created_by_id,
      creator.name AS created_by_name,
      cs.created_at,
      cs.updated_at
    FROM company_schedules cs
    JOIN users u ON cs.user_id = u.id
    LEFT JOIN users creator ON cs.created_by_id = creator.id
    WHERE ${scheduleWhere.join(' AND ')}
  `;

  // Fetch from tasks to also visualize allocated tasks on calendar,
  // excluding tasks that are already represented in company_schedules, and exclude meal/break tasks
  taskWhere.push('(t.is_break IS NOT TRUE AND t.title NOT IN (\'Lunch Break\', \'Workshop\'))');
  taskWhere.push('(t.id NOT IN (SELECT task_id FROM company_schedules WHERE task_id IS NOT NULL))');
  taskWhere.push(`NOT EXISTS (
    SELECT 1 FROM company_schedules cs 
    WHERE cs.user_id = t.user_id 
      AND cs.schedule_date = t.task_date 
      AND LOWER(TRIM(cs.title)) = LOWER(TRIM(t.title))
  )`);

  const taskSql = `
    SELECT 
      (1000000 + t.id) AS id,
      'task' AS source,
      NULL AS schedule_id,
      t.id AS task_id,
      t.user_id,
      u.name AS user_name,
      u.role AS user_role,
      u.specialization AS user_specialization,
      u.department AS user_department,
      t.task_date AS schedule_date,
      NULL AS start_time,
      CASE 
        WHEN t.deadline_at IS NOT NULL THEN substr(t.deadline_at, 12, 5)
        ELSE NULL 
      END AS end_time,
      t.title,
      t.description,
      'task' AS schedule_type,
      t.priority,
      t.status,
      NULL AS location,
      CASE WHEN t.is_midday = 1 THEN 'Mid-Day Push' ELSE 'Regular Task' END AS shift_name,
      t.reason AS notes,
      t.assigned_by_id AS created_by_id,
      creator.name AS created_by_name,
      t.created_at,
      t.updated_at
    FROM tasks t
    JOIN users u ON t.user_id = u.id
    LEFT JOIN users creator ON t.assigned_by_id = creator.id
    WHERE ${taskWhere.join(' AND ')}
  `;

  // Exclude accounts tasks already represented in tasks or company_schedules
  accountsTaskWhere.push(`NOT EXISTS (
    SELECT 1 FROM tasks t 
    WHERE t.user_id = adt.user_id 
      AND t.task_date = adt.task_date 
      AND LOWER(TRIM(t.title)) = LOWER(TRIM(adt.title))
  )`);
  accountsTaskWhere.push(`NOT EXISTS (
    SELECT 1 FROM company_schedules cs 
    WHERE cs.user_id = adt.user_id 
      AND cs.schedule_date = adt.task_date 
      AND LOWER(TRIM(cs.title)) = LOWER(TRIM(adt.title))
  )`);

  const accountsTaskSql = `
    SELECT 
      (2000000 + adt.id) AS id,
      'accounts_task' AS source,
      NULL AS schedule_id,
      adt.id AS task_id,
      adt.user_id,
      u.name AS user_name,
      u.role AS user_role,
      u.specialization AS user_specialization,
      u.department AS user_department,
      adt.task_date AS schedule_date,
      NULL AS start_time,
      CASE 
        WHEN adt.deadline_at IS NOT NULL THEN substr(adt.deadline_at, 12, 5)
        ELSE NULL 
      END AS end_time,
      adt.title,
      adt.description,
      'task' AS schedule_type,
      adt.priority,
      adt.status,
      NULL AS location,
      CASE WHEN adt.is_midday = 1 THEN 'Mid-Day Push' ELSE COALESCE(adt.category, 'Accounts Task') END AS shift_name,
      adt.notes,
      adt.assigned_by_id AS created_by_id,
      creator.name AS created_by_name,
      adt.created_at,
      adt.updated_at
    FROM accounts_daily_tasks adt
    JOIN users u ON adt.user_id = u.id
    LEFT JOIN users creator ON adt.assigned_by_id = creator.id
    WHERE ${accountsTaskWhere.join(' AND ')}
  `;

  db.all(scheduleSql, scheduleParams, (err1, schedules) => {
    if (err1) return res.status(500).json({ error: err1.message });

    db.all(taskSql, taskParams, (err2, tasks) => {
      if (err2) return res.status(500).json({ error: err2.message });

      db.all(accountsTaskSql, accountsTaskParams, (err3, accountsTasks) => {
        if (err3) return res.status(500).json({ error: err3.message });

        const allItems = [...(schedules || []), ...(tasks || []), ...(accountsTasks || [])];
        allItems.sort((a, b) => {
          if (a.schedule_date !== b.schedule_date) {
            return a.schedule_date.localeCompare(b.schedule_date);
          }
          if (a.start_time && b.start_time) {
            return a.start_time.localeCompare(b.start_time);
          }
          if (a.priority === 'urgent' && b.priority !== 'urgent') return -1;
          if (b.priority === 'urgent' && a.priority !== 'urgent') return 1;
          return 0;
        });

        // Count per date summary
        const dateCounts = {};
        allItems.forEach(item => {
          if (item.schedule_date) {
            dateCounts[item.schedule_date] = (dateCounts[item.schedule_date] || 0) + 1;
          }
        });

        res.json({
          items: allItems,
          total: allItems.length,
          date_counts: dateCounts
        });
      });
    });
  });
});

// 3. GET /api/schedules/daily - Daily company-wide master schedule by date
router.get('/daily', (req, res) => {
  const targetDate = req.query.date || getTodayIST();
  const { role, user_id, search } = req.query;

  let userWhere = ["(status != 'inactive' OR status IS NULL)"];
  let userParams = [];

  if (user_id && user_id !== 'all') {
    userWhere.push('id = ?');
    userParams.push(Number(user_id));
  }

  if (role && role !== 'all') {
    const roleClause = buildRoleCondition(role, 'users');
    if (roleClause) {
      userWhere.push(roleClause.replace(/users\./g, ''));
    }
  }

  if (search) {
    const sTerm = `%${search}%`;
    userWhere.push('(name LIKE ? OR email LIKE ? OR specialization LIKE ? OR department LIKE ?)');
    userParams.push(sTerm, sTerm, sTerm, sTerm);
  }

  const usersQuery = `
    SELECT id, name, email, role, specialization, department, status
    FROM users
    WHERE ${userWhere.join(' AND ')}
    ORDER BY 
      CASE 
        WHEN role = 'director' THEN 1
        WHEN role = 'management' THEN 2
        WHEN role = 'manager' THEN 3
        WHEN role = 'designer' THEN 4
        WHEN role = 'accounts' OR role = 'accountant' THEN 5
        ELSE 6
      END,
      name ASC
  `;

  db.all(usersQuery, userParams, (errUsers, users) => {
    if (errUsers) return res.status(500).json({ error: errUsers.message });

    let scheduleSql = `
      SELECT 
        cs.*,
        'schedule' AS source,
        creator.name AS created_by_name
      FROM company_schedules cs
      LEFT JOIN users creator ON cs.created_by_id = creator.id
      WHERE cs.schedule_date = ?
    `;
    let scheduleSqlParams = [targetDate];

    let taskSql = `
      SELECT 
        t.id,
        t.user_id,
        t.title,
        t.description,
        t.priority,
        t.status,
        t.task_date AS schedule_date,
        t.deadline_at,
        t.timer_status,
        t.total_active_seconds,
        'task' AS source,
        'task' AS schedule_type,
        creator.name AS created_by_name
      FROM tasks t
      LEFT JOIN users creator ON t.assigned_by_id = creator.id
      WHERE t.task_date = ?
        AND (t.is_break IS NOT TRUE AND t.title NOT IN ('Lunch Break', 'Workshop'))
        AND (t.id NOT IN (SELECT task_id FROM company_schedules WHERE task_id IS NOT NULL))
        AND NOT EXISTS (
          SELECT 1 FROM company_schedules cs 
          WHERE cs.user_id = t.user_id 
            AND cs.schedule_date = t.task_date 
            AND LOWER(TRIM(cs.title)) = LOWER(TRIM(t.title))
        )
    `;
    let taskSqlParams = [targetDate];

    let accountsTaskSql = `
      SELECT 
        adt.id,
        adt.user_id,
        adt.title,
        adt.description,
        adt.priority,
        adt.status,
        adt.task_date AS schedule_date,
        adt.deadline_at,
        adt.timer_status,
        adt.total_active_seconds,
        'accounts_task' AS source,
        'task' AS schedule_type,
        creator.name AS created_by_name
      FROM accounts_daily_tasks adt
      LEFT JOIN users creator ON adt.assigned_by_id = creator.id
      WHERE adt.task_date = ?
        AND NOT EXISTS (
          SELECT 1 FROM tasks t 
          WHERE t.user_id = adt.user_id 
            AND t.task_date = adt.task_date 
            AND LOWER(TRIM(t.title)) = LOWER(TRIM(adt.title))
        )
        AND NOT EXISTS (
          SELECT 1 FROM company_schedules cs 
          WHERE cs.user_id = adt.user_id 
            AND cs.schedule_date = adt.task_date 
            AND LOWER(TRIM(cs.title)) = LOWER(TRIM(adt.title))
        )
    `;
    let accountsTaskSqlParams = [targetDate];

    if (user_id && user_id !== 'all') {
      scheduleSql += ' AND cs.user_id = ?';
      scheduleSqlParams.push(Number(user_id));
      taskSql += ' AND t.user_id = ?';
      taskSqlParams.push(Number(user_id));
      accountsTaskSql += ' AND adt.user_id = ?';
      accountsTaskSqlParams.push(Number(user_id));
    }

    db.all(scheduleSql, scheduleSqlParams, (errSchedules, schedules) => {
      if (errSchedules) return res.status(500).json({ error: errSchedules.message });

      db.all(taskSql, taskSqlParams, (errTasks, tasks) => {
        if (errTasks) return res.status(500).json({ error: errTasks.message });

        db.all(accountsTaskSql, accountsTaskSqlParams, (errAccounts, accountsTasks) => {
          if (errAccounts) return res.status(500).json({ error: errAccounts.message });

          const userScheduleMap = {};
          (users || []).forEach(u => {
            userScheduleMap[u.id] = {
              user: u,
              schedules: [],
              tasks: [],
              total_items: 0,
              has_urgent: false,
              is_active_working: false
            };
          });

          (schedules || []).forEach(s => {
            if (userScheduleMap[s.user_id]) {
              userScheduleMap[s.user_id].schedules.push(s);
              userScheduleMap[s.user_id].total_items++;
              if (s.priority === 'urgent') userScheduleMap[s.user_id].has_urgent = true;
            }
          });

          (tasks || []).forEach(t => {
            if (userScheduleMap[t.user_id]) {
              userScheduleMap[t.user_id].tasks.push(t);
              userScheduleMap[t.user_id].total_items++;
              if (t.priority === 'urgent') userScheduleMap[t.user_id].has_urgent = true;
              if (t.timer_status === 'running') userScheduleMap[t.user_id].is_active_working = true;
            }
          });

          (accountsTasks || []).forEach(at => {
            if (userScheduleMap[at.user_id]) {
              userScheduleMap[at.user_id].tasks.push(at);
              userScheduleMap[at.user_id].total_items++;
              if (at.priority === 'urgent') userScheduleMap[at.user_id].has_urgent = true;
              if (at.timer_status === 'running') userScheduleMap[at.user_id].is_active_working = true;
            }
          });

          const staffRoster = Object.values(userScheduleMap);
          const scheduledStaffCount = staffRoster.filter(s => s.total_items > 0).length;
          const totalItemsCount = (schedules || []).length + (tasks || []).length + (accountsTasks || []).length;
          const completedCount = (tasks || []).filter(t => t.status === 'completed').length + 
                                 (accountsTasks || []).filter(at => at.status === 'completed').length +
                                 (schedules || []).filter(s => s.status === 'completed').length;
          const urgentCount = (tasks || []).filter(t => t.priority === 'urgent' && t.status !== 'completed').length + 
                              (accountsTasks || []).filter(at => at.priority === 'urgent' && at.status !== 'completed').length +
                              (schedules || []).filter(s => s.priority === 'urgent' && s.status !== 'completed').length;

          res.json({
            date: targetDate,
            summary: {
              total_staff: (users || []).length,
              scheduled_staff: scheduledStaffCount,
              total_items: totalItemsCount,
              completed_items: completedCount,
              urgent_items: urgentCount
            },
            staff: staffRoster
          });
        });
      });
    });
  });
});

// 4. POST /api/schedules - Create new schedule entry for any person
router.post('/', (req, res) => {
  const {
    user_id,
    schedule_date,
    start_time,
    end_time,
    title,
    description,
    schedule_type = 'task',
    priority = 'medium',
    status = 'scheduled',
    location,
    shift_name,
    notes,
    created_by_id,
    also_create_task = false
  } = req.body;

  if (!user_id || !schedule_date || !title) {
    return res.status(400).json({ error: 'user_id, schedule_date, and title are required.' });
  }

  const handleCreateScheduleRecord = (linkedTaskId = null) => {
    const insertSql = `
      INSERT INTO company_schedules (
        user_id, schedule_date, start_time, end_time, title, description,
        schedule_type, priority, status, location, shift_name, notes, created_by_id, task_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      Number(user_id),
      schedule_date,
      start_time || null,
      end_time || null,
      title.trim(),
      description || null,
      schedule_type || 'task',
      priority || 'medium',
      status || 'scheduled',
      location || null,
      shift_name || null,
      notes || null,
      created_by_id ? Number(created_by_id) : null,
      linkedTaskId
    ];

    db.run(insertSql, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });
      const insertedId = this.lastID;

      db.get(`
        SELECT 
          cs.*,
          'schedule' AS source,
          u.name AS user_name,
          u.role AS user_role,
          u.specialization AS user_specialization
        FROM company_schedules cs
        JOIN users u ON cs.user_id = u.id
        WHERE cs.id = ?
      `, [insertedId], (fetchErr, row) => {
        if (fetchErr) return res.status(500).json({ error: fetchErr.message });
        const io = req.app.get('io');
        if (io) io.emit('schedule_created', row);
        res.status(201).json(row);
      });
    });
  };

  // If user requested to push into active daily tasks, insert into tasks first and link ID
  if (also_create_task) {
    const taskInsertSql = `
      INSERT INTO tasks (
        user_id, title, description, priority, task_date, status, assigned_by_id
      ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `;
    db.run(taskInsertSql, [
      Number(user_id),
      title.trim(),
      description || notes || '',
      priority || 'medium',
      schedule_date,
      created_by_id ? Number(created_by_id) : null
    ], function (taskErr) {
      if (taskErr) {
        console.error('Failed to create linked task entry:', taskErr);
        handleCreateScheduleRecord(null);
      } else {
        const newTaskId = this.lastID;
        handleCreateScheduleRecord(newTaskId);
      }
    });
  } else {
    handleCreateScheduleRecord(null);
  }
});

// PATCH /api/schedules/reschedule - Drag and drop instant reschedule or reassign
router.patch('/reschedule', (req, res) => {
  const { source, schedule_id, task_id, id, new_date, new_user_id } = req.body;
  const isTask = source === 'task' || Boolean(task_id) || (id && Number(id) > 1000000);
  const targetId = isTask ? (task_id || (Number(id) > 1000000 ? Number(id) - 1000000 : id)) : (schedule_id || id);

  if (!targetId) {
    return res.status(400).json({ error: 'Missing schedule or task identifier' });
  }

  if (isTask) {
    const fields = [];
    const params = [];
    if (new_date) {
      fields.push('task_date = ?');
      params.push(new_date);
    }
    if (new_user_id) {
      fields.push('user_id = ?');
      params.push(Number(new_user_id));
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(targetId);

    const sql = `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`;
    db.run(sql, params, function(err) {
      if (err) return res.status(500).json({ error: err.message });

      // Also keep linked company_schedules in sync if exists
      if (new_date || new_user_id) {
        const csFields = [];
        const csParams = [];
        if (new_date) { csFields.push('schedule_date = ?'); csParams.push(new_date); }
        if (new_user_id) { csFields.push('user_id = ?'); csParams.push(Number(new_user_id)); }
        csFields.push('updated_at = CURRENT_TIMESTAMP');
        csParams.push(targetId);
        db.run(`UPDATE company_schedules SET ${csFields.join(', ')} WHERE task_id = ?`, csParams, () => {});
      }

      db.get('SELECT * FROM tasks WHERE id = ?', [targetId], (gErr, row) => {
        const io = req.app.get('io');
        if (io) io.emit('task_updated', { id: targetId, task_date: new_date, user_id: new_user_id });
        res.json({ success: true, source: 'task', id: targetId, row });
      });
    });
  } else {
    const fields = [];
    const params = [];
    if (new_date) {
      fields.push('schedule_date = ?');
      params.push(new_date);
    }
    if (new_user_id) {
      fields.push('user_id = ?');
      params.push(Number(new_user_id));
    }
    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(targetId);

    const sql = `UPDATE company_schedules SET ${fields.join(', ')} WHERE id = ?`;
    db.run(sql, params, function(err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get('SELECT * FROM company_schedules WHERE id = ?', [targetId], (gErr, row) => {
        // Also keep linked task in sync if this schedule was linked to a task
        if (row && row.task_id && (new_date || new_user_id)) {
          const tFields = [];
          const tParams = [];
          if (new_date) { tFields.push('task_date = ?'); tParams.push(new_date); }
          if (new_user_id) { tFields.push('user_id = ?'); tParams.push(Number(new_user_id)); }
          tFields.push('updated_at = CURRENT_TIMESTAMP');
          tParams.push(row.task_id);
          db.run(`UPDATE tasks SET ${tFields.join(', ')} WHERE id = ?`, tParams, () => {});
        }

        const io = req.app.get('io');
        if (io) io.emit('schedule_updated', { id: targetId, schedule_date: new_date, user_id: new_user_id });
        res.json({ success: true, source: 'schedule', id: targetId, row });
      });
    });
  }
});

// 5. PUT /api/schedules/:id - Update schedule or linked task entry
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const {
    source,
    task_id,
    schedule_id,
    user_id,
    schedule_date,
    start_time,
    end_time,
    title,
    description,
    schedule_type,
    priority,
    status,
    location,
    shift_name,
    notes
  } = req.body;

  const isTask = source === 'task' || Boolean(task_id) || Number(id) > 1000000;
  const targetId = isTask ? (task_id || (Number(id) > 1000000 ? Number(id) - 1000000 : id)) : (schedule_id || id);

  if (isTask) {
    const updateSql = `
      UPDATE tasks SET
        user_id = COALESCE(?, user_id),
        task_date = COALESCE(?, task_date),
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        priority = COALESCE(?, priority),
        status = COALESCE(?, status),
        reason = COALESCE(?, reason),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;
    db.run(updateSql, [
      user_id !== undefined ? Number(user_id) : null,
      schedule_date !== undefined ? schedule_date : null,
      title !== undefined ? title.trim() : null,
      description !== undefined ? description : null,
      priority !== undefined ? priority : null,
      status !== undefined ? status : null,
      notes !== undefined ? notes : null,
      targetId
    ], function(err) {
      if (err) return res.status(500).json({ error: err.message });

      // Synchronize linked schedule if exists
      db.run(`
        UPDATE company_schedules SET
          user_id = COALESCE(?, user_id),
          schedule_date = COALESCE(?, schedule_date),
          title = COALESCE(?, title),
          priority = COALESCE(?, priority),
          status = COALESCE(?, status),
          updated_at = CURRENT_TIMESTAMP
        WHERE task_id = ?
      `, [
        user_id !== undefined ? Number(user_id) : null,
        schedule_date !== undefined ? schedule_date : null,
        title !== undefined ? title.trim() : null,
        priority !== undefined ? priority : null,
        status !== undefined ? status : null,
        targetId
      ], () => {});

      db.get('SELECT * FROM tasks WHERE id = ?', [targetId], (fetchErr, row) => {
        const io = req.app.get('io');
        if (io) io.emit('task_updated', row);
        res.json({ source: 'task', ...row });
      });
    });
  } else {
    const updateSql = `
      UPDATE company_schedules SET
        user_id = COALESCE(?, user_id),
        schedule_date = COALESCE(?, schedule_date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        schedule_type = COALESCE(?, schedule_type),
        priority = COALESCE(?, priority),
        status = COALESCE(?, status),
        location = COALESCE(?, location),
        shift_name = COALESCE(?, shift_name),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    db.run(updateSql, [
      user_id !== undefined ? Number(user_id) : null,
      schedule_date !== undefined ? schedule_date : null,
      start_time !== undefined ? start_time : null,
      end_time !== undefined ? end_time : null,
      title !== undefined ? title.trim() : null,
      description !== undefined ? description : null,
      schedule_type !== undefined ? schedule_type : null,
      priority !== undefined ? priority : null,
      status !== undefined ? status : null,
      location !== undefined ? location : null,
      shift_name !== undefined ? shift_name : null,
      notes !== undefined ? notes : null,
      targetId
    ], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get('SELECT * FROM company_schedules WHERE id = ?', [targetId], (fetchErr, row) => {
        // If linked to a task in tasks table, keep it synchronized too
        if (row && row.task_id) {
          db.run(`
            UPDATE tasks SET
              user_id = COALESCE(?, user_id),
              task_date = COALESCE(?, task_date),
              title = COALESCE(?, title),
              priority = COALESCE(?, priority),
              status = COALESCE(?, status),
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `, [
            user_id !== undefined ? Number(user_id) : null,
            schedule_date !== undefined ? schedule_date : null,
            title !== undefined ? title.trim() : null,
            priority !== undefined ? priority : null,
            status !== undefined ? status : null,
            row.task_id
          ], () => {});
        }

        const io = req.app.get('io');
        if (io) io.emit('schedule_updated', row);
        res.json({ source: 'schedule', ...row });
      });
    });
  }
});

// 6. DELETE /api/schedules/:id - Delete schedule entry or linked task
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const source = req.query.source || req.body?.source;
  const isTask = source === 'task' || Number(id) > 1000000;
  const targetId = isTask ? (Number(id) > 1000000 ? Number(id) - 1000000 : id) : id;

  if (isTask) {
    db.get('SELECT * FROM tasks WHERE id = ?', [targetId], (fetchErr, taskRow) => {
      db.run('DELETE FROM tasks WHERE id = ?', [targetId], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        // Clean up linked or identical company_schedules row
        if (taskRow) {
          db.run(`
            DELETE FROM company_schedules 
            WHERE task_id = ? 
               OR (user_id = ? AND schedule_date = ? AND LOWER(TRIM(title)) = LOWER(TRIM(?)))
          `, [targetId, taskRow.user_id, taskRow.task_date, taskRow.title], () => {});
        }

        const io = req.app.get('io');
        if (io) io.emit('task_deleted', { id: targetId });
        res.json({ message: 'Task deleted successfully', id: Number(targetId), source: 'task' });
      });
    });
  } else {
    db.get('SELECT * FROM company_schedules WHERE id = ?', [targetId], (fetchErr, schedRow) => {
      db.run('DELETE FROM company_schedules WHERE id = ?', [targetId], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        // Clean up linked or identical tasks row
        if (schedRow) {
          if (schedRow.task_id) {
            db.run('DELETE FROM tasks WHERE id = ?', [schedRow.task_id], () => {});
          } else {
            db.run(`
              DELETE FROM tasks 
              WHERE user_id = ? AND task_date = ? AND LOWER(TRIM(title)) = LOWER(TRIM(?))
            `, [schedRow.user_id, schedRow.schedule_date, schedRow.title], () => {});
          }
        }

        const io = req.app.get('io');
        if (io) io.emit('schedule_deleted', { id: targetId });
        res.json({ message: 'Schedule entry deleted successfully', id: Number(targetId), source: 'schedule' });
      });
    });
  }
});

module.exports = router;
