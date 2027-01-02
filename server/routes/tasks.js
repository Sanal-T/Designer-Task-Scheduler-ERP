const express = require('express');
const router = express.Router();
const db = require('../database');
const { clampSessionTime } = require('../services/autoPauseService');
const getTaskWithUser = require('../services/getTaskWithUser');

const access = require('../services/access');
router.use((req, res, next) => {
  const staff = req.staff || access.read(req);
  if (!staff) return res.status(401).json({ error: 'Sign in again to continue.' });
  req.staff = staff;
  if (staff.role === 'designer') req.designerId = staff.id;
  if (/^\/(logs\/|[^/]+\/duration)/i.test(req.path) && staff.role !== 'developer') {
    return res.status(403).json({error: 'Only the developer may edit time logs.'});
  }
  next();
});

// GET tasks with optional filters
router.get('/', (req, res) => {
  const { user_id, assigned_by_id, date, status, include_breaks, breaks_only } = req.query;
  let query = `
    SELECT t.*, 
           u.name as user_name, u.specialization as user_specialization,
           mgr.name as assigned_by_name, mgr.specialization as assigned_by_role,
           del.name as delegated_by_name, del.specialization as delegated_by_role
    FROM tasks t 
    JOIN users u ON t.user_id = u.id 
    LEFT JOIN users mgr ON t.assigned_by_id = mgr.id
    LEFT JOIN users del ON t.delegated_by_id = del.id
    WHERE 1=1
  `;
  const params = [];

  if (req.designerId) {
    query += ' AND (t.user_id = ? OR EXISTS (SELECT 1 FROM task_time_logs own WHERE own.task_id = t.id AND own.user_id = ?))';
    params.push(req.designerId, req.designerId);
  } else if (user_id) {
    query += " AND t.user_id = ?";
    params.push(user_id);
  }
  if (assigned_by_id) {
    query += " AND t.assigned_by_id = ?";
    params.push(assigned_by_id);
  }
  if (date) {
    query += " AND t.task_date = ?";
    params.push(date);
  }
  if (status) {
    query += " AND t.status = ?";
    params.push(status);
  }

  // Break / shift activity filter: by default exclude non-work breaks unless explicitly requested for reports
  if (breaks_only === 'true' || breaks_only === '1') {
    query += " AND (t.is_break IS TRUE OR t.title IN ('Lunch Break', 'Workshop'))";
  } else if (include_breaks !== 'true' && include_breaks !== '1') {
    query += " AND (t.is_break IS NOT TRUE AND t.title NOT IN ('Lunch Break', 'Workshop'))";
  }

  query += " ORDER BY t.task_date DESC, t.id DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    // Efficiently map all time logs into tasks with user attribution
    db.all(
      `SELECT l.*, u.name as user_name, u.role as user_role, u.specialization as user_specialization 
       FROM task_time_logs l 
       LEFT JOIN users u ON l.user_id = u.id 
       ORDER BY l.id ASC`,
      [],
      (lErr, allLogs) => {
        if (lErr) return res.status(500).json({ error: 'Could not load work sessions.' });
        const logMap = {};
        if (allLogs) {
          allLogs.forEach(log => {
            if (!logMap[log.task_id]) logMap[log.task_id] = [];
            logMap[log.task_id].push(log);
          });
        }
        rows.forEach(t => {
          t.time_logs = logMap[t.id] || [];
          if (req.designerId) {
            const unfinished = t.time_logs.filter(l => l.work_key && !l.work_completed_at);
            const ownKeys = new Set(unfinished.filter(l => Number(l.user_id) === req.designerId).map(l => l.work_key));
            if (Number(t.user_id) === req.designerId) {
              t.handoff_tasks = [...new Set(unfinished.filter(l => !ownKeys.has(l.work_key)).map(l => l.activity_type))];
            } else {
              t.earlier_seconds = 0;
              t.timer_status = 'idle';
            }
            t.time_logs = t.time_logs.filter(l => Number(l.user_id) === req.designerId);
            t.total_active_seconds = Number(t.earlier_seconds || 0) + t.time_logs.reduce((sum, l) => sum + Number(l.duration_seconds), 0);
          }
        });
        res.json(rows);
      }
    );
  });
});

// GET /api/tasks/time-tracker - Fetch detailed session time tracking logs for all or single designer
router.get('/time-tracker', (req, res) => {
  const { user_id, date, start_date, end_date } = req.query;

  let query = `
    SELECT 
      l.id as session_id,
      l.task_id,
      l.user_id,
      u.name as user_name,
      u.specialization,
      u.department,
      t.title as task_title,
      t.description as task_description,
      t.priority,
      t.is_midday,
      t.status as task_status,
      t.timer_status,
      t.task_date,
      t.completed_at,
      l.start_time,
      l.end_time,
      l.duration_seconds,
      COALESCE(l.activity_type, 'Design Work') as activity_type,
      l.notes
    FROM task_time_logs l
    JOIN tasks t ON l.task_id = t.id
    JOIN users u ON l.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (req.designerId || user_id) {
    query += " AND l.user_id = ?";
    params.push(req.designerId || user_id);
  }
  if (date) {
    query += " AND (date(l.start_time) = date(?) OR t.task_date = ?)";
    params.push(date, date);
  } else if (start_date && end_date) {
    query += " AND (date(l.start_time) BETWEEN date(?) AND date(?) OR t.task_date BETWEEN ? AND ?)";
    params.push(start_date, end_date, start_date, end_date);
  }

  query += " ORDER BY l.start_time ASC, l.id ASC";

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// GET task session time logs
router.get('/:id/logs', (req, res) => {
  const taskId = req.params.id;
  const query = `
    SELECT l.*, u.name as user_name 
    FROM task_time_logs l
    LEFT JOIN users u ON l.user_id = u.id
    WHERE l.task_id = ?
    ORDER BY l.id ASC
  `;
  db.all(query, [taskId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(req.designerId ? rows.filter(l => Number(l.user_id) === req.designerId) : rows);
  });
});

// PUT update session log: start_time, end_time, duration_seconds, activity_type, notes (restricted to Developer)
router.put('/logs/:logId', (req, res) => {
  const logId = req.params.logId;
  const { activity_type, notes, duration_seconds, start_time, end_time, editor_name, editor_role } = req.body;

  const isArjun = (
    editor_name === 'M S Arjun' ||
    editor_role === 'developer' ||
    req.headers['x-user-role'] === 'developer' ||
    req.headers['x-user-name'] === 'M S Arjun'
  );

  const hasTimeEdit = duration_seconds !== undefined || start_time !== undefined || end_time !== undefined;
  if (hasTimeEdit && !isArjun) {
    return res.status(403).json({ error: 'Permission denied. Only Developer has authorization to adjust session times.' });
  }

  db.get('SELECT * FROM task_time_logs WHERE id = ?', [logId], (sErr, existingLog) => {
    if (sErr || !existingLog) return res.status(404).json({ error: 'Session log not found' });

    let finalStart = start_time !== undefined ? start_time : existingLog.start_time;
    let finalEnd = end_time !== undefined ? end_time : existingLog.end_time;
    let finalDuration = duration_seconds !== undefined ? Math.max(0, parseInt(duration_seconds, 10) || 0) : null;

    if (finalDuration === null && finalStart && finalEnd) {
      const sMs = new Date(finalStart).getTime();
      const eMs = new Date(finalEnd).getTime();
      if (!isNaN(sMs) && !isNaN(eMs) && eMs >= sMs) {
        finalDuration = Math.max(0, Math.floor((eMs - sMs) / 1000));
      }
    }

    let query = 'UPDATE task_time_logs SET ';
    const updates = [];
    const params = [];

    if (activity_type) {
      updates.push('activity_type = ?');
      params.push(activity_type);
    }
    if (notes !== undefined) {
      updates.push('notes = ?');
      params.push(notes);
    }
    if (start_time !== undefined) {
      updates.push('start_time = ?');
      params.push(finalStart);
    }
    if (end_time !== undefined) {
      updates.push('end_time = ?');
      params.push(finalEnd);
    }
    if (finalDuration !== null) {
      updates.push('duration_seconds = ?');
      params.push(finalDuration);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields provided to update' });
    }

    query += updates.join(', ') + ' WHERE id = ?';
    params.push(logId);

    db.run(query, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });

      // Recalculate total_active_seconds on the task
      db.get('SELECT SUM(duration_seconds) as total FROM task_time_logs WHERE task_id = ?', [existingLog.task_id], (sumErr, sumRow) => {
        const newTotal = (sumRow && sumRow.total) || 0;
        db.run(
          'UPDATE tasks SET total_active_seconds = earlier_seconds + ?, updated_at = ? WHERE id = ?',
          [newTotal, new Date().toISOString(), existingLog.task_id],
          () => {
            getTaskWithUser(existingLog.task_id, (tErr, updatedTask) => {
              const io = req.app.get('io');
              if (io && updatedTask) io.emit('task_updated', updatedTask);
              res.json({ success: true, updatedLogId: logId, task: updatedTask });
            });
          }
        );
      });
    });
  });
});

// DELETE session log (restricted to M S Arjun)
router.delete('/logs/:logId', (req, res) => {
  const logId = req.params.logId;
  const { editor_name, editor_role } = req.body || {};
  const isArjun = (
    editor_name === 'M S Arjun' ||
    editor_role === 'developer' ||
    req.headers['x-user-role'] === 'developer' ||
    req.headers['x-user-name'] === 'M S Arjun'
  );

  if (!isArjun) {
    return res.status(403).json({ error: 'Permission denied. Only M S Arjun has authorization to delete session logs.' });
  }

  db.get('SELECT * FROM task_time_logs WHERE id = ?', [logId], (sErr, log) => {
    if (sErr || !log) return res.status(404).json({ error: 'Session log not found' });

    db.run('DELETE FROM task_time_logs WHERE id = ?', [logId], function (dErr) {
      if (dErr) return res.status(500).json({ error: dErr.message });

      // Recalculate total_active_seconds on the task
      db.get('SELECT SUM(duration_seconds) as total FROM task_time_logs WHERE task_id = ?', [log.task_id], (sumErr, sumRow) => {
        const newTotal = (sumRow && sumRow.total) || 0;
        db.run(
          'UPDATE tasks SET total_active_seconds = earlier_seconds + ?, updated_at = ? WHERE id = ?',
          [newTotal, new Date().toISOString(), log.task_id],
          () => {
            getTaskWithUser(log.task_id, (tErr, updatedTask) => {
              const io = req.app.get('io');
              if (io && updatedTask) io.emit('task_updated', updatedTask);
              res.json({ success: true, deletedLogId: logId, task: updatedTask });
            });
          }
        );
      });
    });
  });
});

// POST new task (or restore deleted task)
router.post('/', (req, res) => {
  const { id, user_id, assigned_by_id = null, delegated_by_id = null, title, description, priority = 'medium', task_date, deadline_at = null, is_midday = 0, status = 'pending', timer_status = 'idle', total_active_seconds = 0 } = req.body;

  if (!user_id || !title || !task_date) {
    return res.status(400).json({ error: 'User ID, title, and task_date are required' });
  }

  // Akhil P Kumar profile task delegation restriction (allowed: himself and signage department designers)
  if (Number(assigned_by_id) === 8 || Number(delegated_by_id) === 8) {
    const allowedAkhilAssignees = [6, 7, 8, 9, 10, 11];
    if (!allowedAkhilAssignees.includes(Number(user_id))) {
      return res.status(403).json({ error: 'Akhil P Kumar can only assign tasks to himself and designer employees in his department.' });
    }
  }

  // Sign Technician Leads (Joshy Vasu: 51, Devadas E K: 44, Akash Rana: 83, Ratheesh K S: 65)
  const signLeadIds = [51, 44, 83, 65];
  const assignerId = Number(assigned_by_id) || Number(delegated_by_id);
  if (signLeadIds.includes(assignerId)) {
    const allowedTechAssignees = [54, 57, 60, 61, 64, assignerId];
    if (!allowedTechAssignees.includes(Number(user_id))) {
      return res.status(403).json({ error: 'Sign Technician leads can only assign tasks to subordinate Sign Technicians (Nav Raj Rana, Pappu Kumar Rana, Rahul R Nair, Raj Kumar Rana, Raju Rana).' });
    }
  }

  // Fabrication Manager: Remanan N N (71)
  if (assignerId === 71) {
    const allowedRemananAssignees = [85, 81, 35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82, 71];
    if (!allowedRemananAssignees.includes(Number(user_id))) {
      return res.status(403).json({ error: 'Remanan N N can only assign tasks to Sunil Aliyar, Vijesh A V, or fabrication and welding team members.' });
    }
  }

  // Welder & Fabrication Leads: Sunil Aliyar (85), Vijesh A V (81)
  const welderLeadIds = [85, 81];
  if (welderLeadIds.includes(assignerId)) {
    const allowedWelderAssignees = [35, 37, 36, 42, 38, 46, 45, 70, 47, 52, 49, 53, 69, 72, 84, 80, 74, 76, 78, 82, assignerId];
    if (!allowedWelderAssignees.includes(Number(user_id))) {
      return res.status(403).json({ error: 'Welder and fabrication leads can only assign tasks to fabrication and welding team members.' });
    }
  }

  // House Keeping: Sunil C M (79) & Binu Ajith (43) - can add tasks for themselves only
  if (assignerId === 79 || assignerId === 43) {
    if (Number(user_id) !== assignerId) {
      return res.status(403).json({ error: 'House Keeping staff can only add tasks for themselves.' });
    }
  }

  const isBreakVal = Boolean(
    req.body.is_break === true ||
    req.body.is_break === 1 ||
    title.trim().toLowerCase().includes('lunch') ||
    title.trim().toLowerCase() === 'workshop' ||
    (description && description.toLowerCase().includes('intermission'))
  );

  let query, params;
  if (id) {
    query = `
      INSERT INTO tasks (id, user_id, assigned_by_id, delegated_by_id, title, description, priority, task_date, deadline_at, is_midday, status, timer_status, total_active_seconds, is_break) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    params = [id, user_id, assigned_by_id || null, delegated_by_id || null, title.trim(), description ? description.trim() : '', priority, task_date, deadline_at || null, is_midday ? 1 : 0, status || 'pending', timer_status || 'idle', total_active_seconds || 0, isBreakVal];
  } else {
    query = `
      INSERT INTO tasks (user_id, assigned_by_id, delegated_by_id, title, description, priority, task_date, deadline_at, is_midday, status, timer_status, total_active_seconds, is_break) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    params = [user_id, assigned_by_id || null, delegated_by_id || null, title.trim(), description ? description.trim() : '', priority, task_date, deadline_at || null, is_midday ? 1 : 0, status || 'pending', timer_status || 'idle', total_active_seconds || 0, isBreakVal];
  }

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const newTaskId = id || this.lastID;
    getTaskWithUser(newTaskId, (err, task) => {
      if (err) return res.status(500).json({ error: err.message });

      // If assigned to an accounts staff user, sync to accounts_daily_tasks so it appears in Accounts ERP
      db.get('SELECT * FROM users WHERE id = ?', [user_id], (uErr, targetUser) => {
        if (targetUser && (
          targetUser.role === 'accounts' ||
          targetUser.role === 'accountant' ||
          Number(targetUser.id) === 88 ||
          (targetUser.name || '').toLowerCase().includes('sreeja') ||
          (targetUser.department || '').toLowerCase().includes('account') ||
          (targetUser.specialization || '').toLowerCase().includes('account') ||
          (targetUser.department || '').toLowerCase().includes('finance') ||
          (targetUser.specialization || '').toLowerCase().includes('finance')
        )) {
          const insertAccountsTaskSql = `
            INSERT INTO accounts_daily_tasks (
              user_id, assigned_to_name, title, description, category,
              task_date, priority, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `;
          db.run(insertAccountsTaskSql, [
            targetUser.id,
            targetUser.name,
            title.trim(),
            description ? description.trim() : '',
            'General Accounts',
            task_date || new Date().toISOString().split('T')[0],
            priority || 'medium',
            status || 'pending',
            `Assigned via Task Hub (Task #${newTaskId})`
          ], (accErr) => {
            const ioInstance = req.app.get('io');
            if (!accErr && ioInstance) {
              ioInstance.emit('accounts_task_created', {
                user_id: targetUser.id,
                assigned_to_name: targetUser.name,
                title: title.trim(),
                task_date: task_date || new Date().toISOString().split('T')[0]
              });
            }
          });
        }
      });

      const io = req.app.get('io');
      if (io) {
        io.emit('task_created', task);
      }

      res.status(201).json(task);
    });
  });
});

// PUT timer action (start, pause, stop, reset)
router.put('/:id/timer', (req, res) => {
  const taskId = req.params.id;
  const { action, activity_type, notes } = req.body; // 'start', 'pause', 'stop', 'reset'

  if (!['start', 'pause', 'stop_work', 'stop', 'complete', 'reset'].includes(action)) {
    return res.status(400).json({ error: 'Invalid timer action. Expected start, pause, stop_work, stop, complete, or reset.' });
  }

  getTaskWithUser(taskId, (err, task) => {
    if (err || !task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (req.designerId && Number(task.user_id) !== req.designerId) return res.sendStatus(403);
    if (!task.is_break && (task.project_key || task.time_logs.some(l => l.work_key) || req.designerId)) {
      return res.status(409).json({ error: 'Use the project task timer.' });
    }
    const now = new Date().toISOString();

    if (action === 'start') {
      const firstStartedAt = task.first_started_at || now;
      const activity = activity_type || 'Design Work';

      // Close any previous open session log just in case (with 8:00 PM cutoff clamp)
      db.get(
        "SELECT * FROM task_time_logs WHERE task_id = ? AND end_time IS NULL ORDER BY id DESC LIMIT 1",
        [taskId],
        (prevErr, prevSession) => {
          const finalizeStart = () => {
            const sessionUserId = req.body.user_id ? Number(req.body.user_id) : task.user_id;
            // Create new work session log with activity type
            db.run(
              "INSERT INTO task_time_logs (task_id, user_id, start_time, activity_type, notes) VALUES (?, ?, ?, ?, ?)",
              [taskId, sessionUserId, now, activity, notes || null],
              (logErr) => {
                if (logErr) console.error('Error inserting task_time_log:', logErr.message);

                // Update task timer status with UTC ISO timestamp now
                db.run(
                  "UPDATE tasks SET timer_status = 'running', status = 'pending', first_started_at = ?, updated_at = ? WHERE id = ?",
                  [firstStartedAt, now, taskId],
                  (uErr) => {
                    if (uErr) return res.status(500).json({ error: uErr.message });

                    getTaskWithUser(taskId, (tErr, updatedTask) => {
                      if (tErr) return res.status(500).json({ error: tErr.message });

                      const io = req.app.get('io');
                      if (io) io.emit('task_updated', updatedTask);
                      res.json(updatedTask);
                    });
                  }
                );
              }
            );
          };

          if (prevSession && prevSession.start_time) {
            const clamped = clampSessionTime(prevSession.start_time, now);
            const clampedPrevNotes = clamped.isAutoClamped
              ? (prevSession.notes ? prevSession.notes.trim() + ' ' : '') + '[Auto-paused at 8:00 PM]'
              : prevSession.notes;
            db.run(
              "UPDATE task_time_logs SET end_time = ?, duration_seconds = ?, notes = ? WHERE id = ?",
              [clamped.endTimeIso, clamped.durationSeconds, clampedPrevNotes, prevSession.id],
              () => finalizeStart()
            );
          } else {
            db.run(
              "UPDATE task_time_logs SET end_time = ? WHERE task_id = ? AND end_time IS NULL",
              [now, taskId],
              () => finalizeStart()
            );
          }
        }
      );
    } else if (action === 'pause' || action === 'stop_work' || action === 'stop' || action === 'complete') {
      const isCompleteAction = action === 'stop' || action === 'complete';

      // Find open session log and calculate session duration (with 8:00 PM cutoff clamp)
      db.get(
        "SELECT * FROM task_time_logs WHERE task_id = ? AND end_time IS NULL ORDER BY id DESC LIMIT 1",
        [taskId],
        (sErr, session) => {
          let sessionDuration = 0;
          let effectiveEndTime = now;
          let clampedNotes = notes || (session ? session.notes : null);

          if (session && session.start_time) {
            const clamped = clampSessionTime(session.start_time, now);
            sessionDuration = clamped.durationSeconds;
            effectiveEndTime = clamped.endTimeIso;
            if (clamped.isAutoClamped) {
              clampedNotes = (clampedNotes ? clampedNotes.trim() + ' ' : '') + '[Auto-paused at 8:00 PM]';
            }
          }

          // Close active session log and update notes / activity type if provided
          db.run(
            `UPDATE task_time_logs 
             SET end_time = ?, 
                 duration_seconds = ?,
                 activity_type = COALESCE(?, activity_type),
                 notes = COALESCE(?, notes)
             WHERE task_id = ? AND end_time IS NULL`,
            [effectiveEndTime, sessionDuration, activity_type || null, clampedNotes || null, taskId],
            () => {
              db.get("SELECT COALESCE(SUM(duration_seconds), 0) AS total FROM task_time_logs WHERE task_id = ?", [taskId], (sumErr, sumRow) => {
                const newTotalActiveSeconds = sumRow ? Number(sumRow.total) : (Number(task.total_active_seconds || 0) + Number(sessionDuration || 0));
                const newTimerStatus = isCompleteAction ? 'stopped' : 'paused';
                const newStatus = isCompleteAction ? 'completed' : (task.status === 'completed' ? 'completed' : 'pending');
                const completedAt = isCompleteAction ? effectiveEndTime : task.completed_at;

                db.run(
                  `UPDATE tasks 
                   SET timer_status = ?, 
                       status = ?, 
                       total_active_seconds = ?, 
                       completed_at = ?, 
                       updated_at = ? 
                   WHERE id = ?`,
                  [newTimerStatus, newStatus, newTotalActiveSeconds, completedAt, effectiveEndTime, taskId],
                  (uErr) => {
                    if (uErr) return res.status(500).json({ error: uErr.message });

                    getTaskWithUser(taskId, (tErr, updatedTask) => {
                      if (tErr) return res.status(500).json({ error: tErr.message });

                      const io = req.app.get('io');
                      if (io) io.emit('task_updated', updatedTask);
                      res.json(updatedTask);
                    });
                  }
                );
              });
            }
          );
        }
      );
    } else if (action === 'reset') {
      // Reset task timer to 0
      db.run("DELETE FROM task_time_logs WHERE task_id = ?", [taskId], () => {
        db.run(
          `UPDATE tasks 
           SET timer_status = 'idle', 
               first_started_at = NULL, 
               completed_at = NULL, 
               total_active_seconds = 0, 
               updated_at = ? 
           WHERE id = ?`,
          [now, taskId],
          (uErr) => {
            if (uErr) return res.status(500).json({ error: uErr.message });

            getTaskWithUser(taskId, (tErr, updatedTask) => {
              if (tErr) return res.status(500).json({ error: tErr.message });

              const io = req.app.get('io');
              if (io) io.emit('task_updated', updatedTask);
              res.json(updatedTask);
            });
          }
        );
      });
    }
  });
});

// PUT adjust total active duration - RESTRICTED TO M S ARJUN ONLY
router.put('/:id/duration', (req, res) => {
  const taskId = req.params.id;
  const { total_active_seconds, reason, editor_name, editor_role } = req.body || {};

  const isArjun = (
    editor_name === 'M S Arjun' ||
    editor_role === 'developer' ||
    req.headers['x-user-role'] === 'developer' ||
    req.headers['x-user-name'] === 'M S Arjun'
  );

  if (!isArjun) {
    return res.status(403).json({
      error: 'Permission denied. Task duration override is strictly restricted to M S Arjun (Developer).'
    });
  }

  const targetSeconds = Math.max(0, parseInt(total_active_seconds, 10) || 0);
  const now = new Date().toISOString();

  getTaskWithUser(taskId, (err, task) => {
    if (err || !task) return res.status(404).json({ error: 'Task not found' });

    // 1. Close any open running session log first
    db.run(
      "UPDATE task_time_logs SET end_time = ? WHERE task_id = ? AND end_time IS NULL",
      [now, taskId],
      () => {
        // 2. Fetch all session logs for this task to synchronize
        db.all("SELECT * FROM task_time_logs WHERE task_id = ? ORDER BY id ASC", [taskId], (lErr, logs) => {
          const updateTaskFinal = () => {
            db.run(
              `UPDATE tasks 
               SET total_active_seconds = ?, 
                   timer_status = (CASE WHEN timer_status = 'running' THEN 'paused' ELSE timer_status END), 
                   updated_at = ? 
               WHERE id = ?`,
              [targetSeconds, now, taskId],
              (uErr) => {
                if (uErr) return res.status(500).json({ error: uErr.message });
                getTaskWithUser(taskId, (tErr, updatedTask) => {
                  if (tErr) return res.status(500).json({ error: tErr.message });
                  const io = req.app.get('io');
                  if (io && updatedTask) io.emit('task_updated', updatedTask);
                  res.json({ success: true, task: updatedTask });
                });
              }
            );
          };

          if (!logs || logs.length === 0) {
            // No previous logs: create a single clean session log for the task date
            const logStart = task.task_date ? `${task.task_date} 10:00:00` : now;
            db.run(
              "INSERT INTO task_time_logs (task_id, user_id, start_time, end_time, duration_seconds, activity_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
              [taskId, task.user_id, logStart, now, targetSeconds, 'Design Work', `Duration adjusted by M S Arjun${reason ? ': ' + reason : ''}`],
              () => updateTaskFinal()
            );
          } else {
            const currentSum = logs.reduce((sum, l) => sum + (l.duration_seconds || 0), 0);
            const delta = targetSeconds - currentSum;

            if (delta === 0) {
              updateTaskFinal();
            } else if (delta > 0) {
              // Add difference to the latest log
              const latestLog = logs[logs.length - 1];
              const newDur = (latestLog.duration_seconds || 0) + delta;
              db.run(
                "UPDATE task_time_logs SET duration_seconds = ?, notes = COALESCE(notes, '') || ? WHERE id = ?",
                [newDur, ` (Adjusted +${Math.round(delta / 60)}m by M S Arjun)`, latestLog.id],
                () => updateTaskFinal()
              );
            } else {
              // Trim excess time starting from latest logs backwards
              let toDeduct = Math.abs(delta);
              const reverseLogs = [...logs].reverse();

              const processTrimming = (idx) => {
                if (idx >= reverseLogs.length || toDeduct <= 0) {
                  return updateTaskFinal();
                }
                const l = reverseLogs[idx];
                const currDur = l.duration_seconds || 0;
                const deduction = Math.min(currDur, toDeduct);
                const newDur = currDur - deduction;
                toDeduct -= deduction;

                db.run(
                  "UPDATE task_time_logs SET duration_seconds = ?, notes = COALESCE(notes, '') || ? WHERE id = ?",
                  [newDur, ' (Trimmed by M S Arjun)', l.id],
                  () => processTrimming(idx + 1)
                );
              };
              processTrimming(0);
            }
          }
        });
      }
    );
  });
});

// PUT update full task details (complete edit task for managers & designers)
router.put('/:id', (req, res) => {
  const rawId = req.params.id || (req.body && req.body.id);
  const taskId = Number(rawId) || parseInt(rawId, 10);
  const { user_id, assigned_by_id, delegated_by_id, title, description, priority, task_date, deadline_at, is_midday, isMidday, status } = req.body || {};

  if (!taskId || isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid or missing task ID' });
  }

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Task title is required' });
  }

  getTaskWithUser(taskId, (err, existingTask) => {
    if (err || !existingTask) {
      return res.status(404).json({ error: `Task #${taskId} not found` });
    }

    if (req.designerId && Number(existingTask.user_id) !== req.designerId) return res.sendStatus(403);
    if (status && status !== existingTask.status && (req.designerId || existingTask.project_key || existingTask.time_logs.some(l => l.work_key))) {
      return res.status(409).json({ error: 'Use Complete Project to change completion.' });
    }
    if (existingTask.timer_status === 'running' && user_id && Number(user_id) !== Number(existingTask.user_id)) {
      return res.status(409).json({ error: 'Pause the timer before reassigning this card.' });
    }
    const newUserId = user_id ? Number(user_id) : existingTask.user_id;
    const newAssignedById = assigned_by_id !== undefined ? (assigned_by_id ? Number(assigned_by_id) : null) : existingTask.assigned_by_id;
    const newDelegatedById = delegated_by_id !== undefined ? (delegated_by_id ? Number(delegated_by_id) : null) : existingTask.delegated_by_id;
    const newTitle = title.trim();
    const newDesc = description !== undefined ? (description ? description.trim() : '') : existingTask.description;
    const newPriority = priority || existingTask.priority;
    const newTaskDate = task_date || existingTask.task_date;
    const newDeadlineAt = deadline_at !== undefined ? (deadline_at || null) : existingTask.deadline_at;
    const targetMidday = is_midday !== undefined ? is_midday : isMidday;
    const newIsMidday = targetMidday !== undefined ? (targetMidday ? 1 : 0) : existingTask.is_midday;
    const newStatus = status || existingTask.status;
    const now = new Date().toISOString();

    const query = `
      UPDATE tasks 
      SET user_id = ?, assigned_by_id = ?, delegated_by_id = ?, title = ?, description = ?, priority = ?, task_date = ?, deadline_at = ?, is_midday = ?, status = ?, updated_at = ?
      WHERE id = ?
    `;

    db.run(query, [newUserId, newAssignedById, newDelegatedById, newTitle, newDesc, newPriority, newTaskDate, newDeadlineAt, newIsMidday, newStatus, now, taskId], function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      getTaskWithUser(taskId, (err, updatedTask) => {
        if (err) return res.status(500).json({ error: err.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('task_updated', updatedTask);
        }

        res.json(updatedTask);
      });
    });
  });
});

// PUT update task status and reason (e.g. completed or incomplete with reason)
router.put('/:id/status', (req, res) => {
  const taskId = req.params.id;
  const { status, reason } = req.body;

  if (!['pending', 'completed', 'incomplete'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value' });
  }

  if (status === 'incomplete' && (!reason || !reason.trim())) {
    return res.status(400).json({ error: 'A reason must be provided when reporting an incomplete task' });
  }

  if (status === 'completed' || req.designerId) {
    const projects = require('../services/projectWork');
    const admin = projects.projectAdmin(req.staff);
    return getTaskWithUser(taskId, (err, card) => {
      if (err || !card) return res.status(404).json({ error: 'Card unavailable.' });
      if (status !== 'completed' && req.designerId !== Number(card.user_id)) return res.sendStatus(403);
      if (status !== 'completed' && card.status === 'completed') return res.status(409).json({error: 'Use Reopen for completed projects.'});
      if (status === 'completed' && (card.project_key || card.time_logs.some(l => l.work_key) || req.designerId)) {
        return projects.transaction(q => projects.closeProject(q, Number(taskId), req.staff, admin)).then(() => {
          req.app.get('io')?.emit('projects_changed');
          res.json({ ok: true });
        }).catch(e => res.status(e.status || 500).json({ error: e.status ? e.message : 'Cannot close project.' }));
      }
      updateStatus();
    });
  }
  updateStatus();
  function updateStatus() {
    const updatedReason = status === 'incomplete' ? reason.trim() : null;
    const now = new Date().toISOString();
    const completedAt = status === 'completed' ? now : null;
    const timerStatus = status === 'completed' ? 'stopped' : 'idle';

    // Check and close any open work session log
    db.get(
      "SELECT * FROM task_time_logs WHERE task_id = ? AND end_time IS NULL ORDER BY id DESC LIMIT 1",
      [taskId],
      (sErr, session) => {
        let sessionDuration = 0;
        if (session && session.start_time) {
          const startMs = new Date(session.start_time).getTime();
          sessionDuration = Math.max(0, Math.floor((new Date(now).getTime() - startMs) / 1000));
        }

        const updateTaskRecord = () => {
          db.get("SELECT COALESCE(SUM(duration_seconds), 0) AS total FROM task_time_logs WHERE task_id = ?", [taskId], (tErr, row) => {
            const newTotalSecs = row ? Number(row.total) : Number(sessionDuration || 0);
            const query = `
              UPDATE tasks
              SET status = ?, reason = ?, completed_at = ?, timer_status = ?, total_active_seconds = earlier_seconds + ?, updated_at = ?
              WHERE id = ?
            `;

            db.run(query, [status, updatedReason, completedAt, timerStatus, newTotalSecs, now, taskId], function (err) {
              if (err) {
                return res.status(500).json({ error: err.message });
              }

              getTaskWithUser(taskId, (err, task) => {
                if (err) return res.status(500).json({ error: err.message });

                const io = req.app.get('io');
                if (io) {
                  io.emit('task_updated', task);
                }

                res.json(task);
              });
            });
          });
        };

        if (session) {
          db.run(
            "UPDATE task_time_logs SET end_time = ?, duration_seconds = ? WHERE id = ?",
            [now, sessionDuration, session.id],
            updateTaskRecord
          );
        } else {
          updateTaskRecord();
        }
      }
    );
  }
});

// Helper to verify if user has authority to reopen tasks for continuation
const canUserReopenTask = (user, task = null) => {
  if (!user) return false;
  // All designers, senior staff, and management are authorized to reopen tasks for client edits continuation
  return true;
};

// PUT /api/tasks/:id/reopen - Reopen a completed/incomplete task as a continuation for client edits (restricted roles)
router.put('/:id/reopen', (req, res) => {
  const body = req.body || {};
  const rawId = req.params.id || body.taskId || body.task_id || body.id || (body.task && body.task.id);
  const taskId = Number(rawId) || parseInt(rawId, 10);

  if (!taskId || isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid or missing task ID for reopening' });
  }

  const userObj = body.user || {};
  const user_id = body.user_id || userObj.id;
  const user_role = body.user_role || userObj.role;
  const user_name = body.user_name || userObj.name;
  const user_spec = body.user_specialization || userObj.specialization;
  const reason = body.reason;

  const executeReopen = (reopener) => {
    getTaskWithUser(taskId, (err, task) => {
      if (err || !task) {
        return res.status(404).json({ error: `Task #${taskId} not found` });
      }

      if (!canUserReopenTask(reopener, task)) {
        return res.status(403).json({
          error: 'Permission Denied: Reopening tasks for continuation is strictly restricted to Senior Designers, Front Office Managers, Project Managers, General Manager, Managing Director, Developer, and task assigners.'
        });
      }

      const now = new Date().toISOString();
      const todayStr = now.split('T')[0];

      // Extract updated fields from body if the user edited them before reopening
      const finalTitle = (body.title && body.title.trim()) || task.title;
      const finalDesc = body.description !== undefined ? (body.description ? body.description.trim() : '') : task.description;
      const finalPriority = body.priority || task.priority;
      const finalUserId = body.assigned_designer_id ? Number(body.assigned_designer_id) : (body.user_id ? Number(body.user_id) : task.user_id);
      const targetMidday = body.is_midday !== undefined ? body.is_midday : body.isMidday;
      const finalIsMidday = targetMidday !== undefined ? (targetMidday ? 1 : 0) : task.is_midday;

      const newTaskDate = body.task_date || (task.task_date < todayStr ? todayStr : task.task_date);
      const reopenerNote = `Reopened on ${todayStr} by ${reopener.name || 'Senior Staff'} for client edits continuation${reason ? ': ' + reason : ''}`;

      // Adjust deadline_at if not provided or in the past so the reopened task isn't immediately overdue
      let newDeadlineAt = body.deadline_at !== undefined ? body.deadline_at : task.deadline_at;
      if (newDeadlineAt) {
        const parts = newDeadlineAt.split('T');
        if (parts.length === 2 && parts[0] < todayStr) {
          newDeadlineAt = `${todayStr}T${parts[1]}`;
        }
      } else {
        newDeadlineAt = `${todayStr}T18:00`;
      }

      // Reopen task: status becomes 'pending', timer_status 'idle', completed_at NULL, task_date advanced to today if in the past
      // All previous total_active_seconds and session logs are 100% PRESERVED!
      db.run(
        `UPDATE tasks 
         SET status = 'pending', 
             completed_at = NULL, 
             timer_status = 'idle', 
             user_id = ?,
             title = ?,
             description = ?,
             priority = ?,
             task_date = ?, 
             deadline_at = ?,
             is_midday = ?,
             reason = ?, 
             rework_count = CASE WHEN COALESCE(rework_count, 0) > 0 THEN rework_count + 1 WHEN reason LIKE 'Reopened on%' THEN 2 ELSE 1 END,
             updated_at = ? 
         WHERE id = ?`,
        [finalUserId, finalTitle, finalDesc, finalPriority, newTaskDate, newDeadlineAt, finalIsMidday, reopenerNote, now, taskId],
        function (uErr) {
          if (uErr) return res.status(500).json({ error: uErr.message });

          getTaskWithUser(taskId, (tErr, updatedTask) => {
            if (tErr) return res.status(500).json({ error: tErr.message });

            const io = req.app.get('io');
            if (io && updatedTask) {
              io.emit('task_updated', updatedTask);
              io.emit('task_reopened', {
                taskId,
                task: updatedTask,
                taskTitle: updatedTask.title,
                designerName: updatedTask.user_name || 'Designer',
                reopener: reopener.name || 'Staff',
                reopenerId: reopener.id,
                reopenerRole: reopener.role || 'designer',
                reason: reason || 'Client requested edits / continuation',
                timestamp: now
              });
            }

            res.json({ success: true, task: updatedTask, message: 'Task successfully reopened as continuation for client edits.' });
          });
        }
      );
    });
  };

  if (user_id) {
    db.get("SELECT id, name, role, specialization FROM users WHERE id = ?", [user_id], (err, user) => {
      if (err || !user) {
        executeReopen({ id: user_id, role: user_role || 'designer', name: user_name || 'Staff', specialization: user_spec || '' });
      } else {
        executeReopen(user);
      }
    });
  } else {
    executeReopen({ role: user_role || 'designer', name: user_name || 'Staff', specialization: user_spec || '' });
  }
});

// PUT /api/tasks/:id/workflow - Update Signage design/estimation/production/print workflow fields
router.put('/:id/workflow', (req, res) => {
  const taskId = Number(req.params.id) || parseInt(req.params.id, 10);
  if (!taskId || isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }

  const {
    material_estimation_status,
    production_details_status,
    print_outsourcing_status,
    print_collection_date,
    rework_count,
    rework_delta
  } = req.body || {};

  const allowedMaterial = new Set(['', 'ongoing', 'pending', 'completed']);
  const allowedProduction = new Set(['', 'details_pending', 'details_ready']);
  const allowedPrint = new Set(['', 'sent', 'received']);

  if (material_estimation_status !== undefined && material_estimation_status !== null && !allowedMaterial.has(String(material_estimation_status))) {
    return res.status(400).json({ error: 'Invalid material estimation status' });
  }
  if (production_details_status !== undefined && production_details_status !== null && !allowedProduction.has(String(production_details_status))) {
    return res.status(400).json({ error: 'Invalid production details status' });
  }
  if (print_outsourcing_status !== undefined && print_outsourcing_status !== null && !allowedPrint.has(String(print_outsourcing_status))) {
    return res.status(400).json({ error: 'Invalid print & outsourcing status' });
  }
  if (print_collection_date !== undefined && print_collection_date !== null && print_collection_date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(print_collection_date))) {
    return res.status(400).json({ error: 'Invalid print collection date format (expected YYYY-MM-DD)' });
  }

  getTaskWithUser(taskId, (err, existingTask) => {
    if (err || !existingTask) {
      return res.status(404).json({ error: `Task #${taskId} not found` });
    }

    const updates = [];
    const params = [];

    if (material_estimation_status !== undefined) {
      updates.push('material_estimation_status = ?');
      params.push(material_estimation_status ? String(material_estimation_status) : null);
    }
    if (production_details_status !== undefined) {
      updates.push('production_details_status = ?');
      params.push(production_details_status ? String(production_details_status) : null);
    }
    if (print_outsourcing_status !== undefined) {
      updates.push('print_outsourcing_status = ?');
      params.push(print_outsourcing_status ? String(print_outsourcing_status) : null);
    }
    if (print_collection_date !== undefined) {
      updates.push('print_collection_date = ?');
      params.push(print_collection_date ? String(print_collection_date) : null);
    }

    const currentRework = Math.max(
      Number(existingTask.rework_count) || 0,
      existingTask.reason && String(existingTask.reason).startsWith('Reopened on') ? 1 : 0
    );

    if (rework_count !== undefined && rework_count !== null) {
      const parsed = Math.max(0, parseInt(rework_count, 10) || 0);
      updates.push('rework_count = ?');
      params.push(parsed);
    } else if (rework_delta !== undefined && rework_delta !== null) {
      const delta = parseInt(rework_delta, 10) || 0;
      updates.push('rework_count = ?');
      params.push(Math.max(0, currentRework + delta));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No workflow fields provided to update' });
    }

    const now = new Date().toISOString();
    updates.push('updated_at = ?');
    params.push(now, taskId);

    db.run(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`, params, (uErr) => {
      if (uErr) return res.status(500).json({ error: uErr.message });

      getTaskWithUser(taskId, (tErr, updatedTask) => {
        if (tErr) return res.status(500).json({ error: tErr.message });
        const io = req.app.get('io');
        if (io && updatedTask) io.emit('task_updated', updatedTask);
        res.json(updatedTask);
      });
    });
  });
});

// DELETE task
router.delete('/:id', (req, res) => {
  const taskId = req.params.id;

  getTaskWithUser(taskId, (err, task) => {
    if (err || !task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    db.run("DELETE FROM tasks WHERE id = ?", [taskId], function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      const io = req.app.get('io');
      if (io) {
        io.emit('task_deleted', { id: taskId, user_id: task.user_id });
      }

      res.json({ message: 'Task deleted successfully', id: taskId });
    });
  });
});

// GET all task work transfer requests (for Management & Designers)
router.get('/transfers/all', (req, res) => {
  const query = `
    SELECT 
      tr.*, 
      t.title as task_title, 
      t.description as task_description,
      t.task_date as task_date,
      t.priority as task_priority,
      t.status as task_status,
      t.is_midday as task_is_midday,
      t.deadline_at as task_deadline_at,
      t.total_active_seconds as task_total_active_seconds,
      t.assigned_by_id as task_assigned_by_id,
      t.user_id as current_task_user_id,
      u_mgr.name as assigned_by_name,
      u_mgr.role as assigned_by_role,
      u_curr.name as current_designer_name,
      u_curr.specialization as current_designer_specialization,
      u_from.name as from_user_name,
      u_from.role as from_user_role,
      u_from.specialization as from_user_specialization,
      u_to.name as to_user_name,
      u_to.role as to_user_role,
      u_to.specialization as to_user_specialization,
      u_appr.name as approved_by_name,
      u_appr.role as approved_by_role
    FROM task_transfers tr
    JOIN tasks t ON tr.task_id = t.id
    JOIN users u_from ON tr.from_user_id = u_from.id
    JOIN users u_to ON tr.to_user_id = u_to.id
    LEFT JOIN users u_mgr ON t.assigned_by_id = u_mgr.id
    LEFT JOIN users u_curr ON t.user_id = u_curr.id
    LEFT JOIN users u_appr ON tr.approved_by_id = u_appr.id
    ORDER BY tr.created_at DESC
  `;
  db.all(query, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(req.designerId ? rows.filter(r => [r.from_user_id,r.to_user_id].map(Number).includes(req.designerId))
      .map(r => ({ ...r, task_total_active_seconds: undefined })) : rows);
  });
});

// Helper to safely pause and close any active open timer session prior to task transfer/reassignment
function closeRunningTimerBeforeTransfer(taskId, fromUserId, callback) {
  const now = new Date().toISOString();
  db.get(
    "SELECT * FROM task_time_logs WHERE task_id = ? AND end_time IS NULL ORDER BY id DESC LIMIT 1",
    [taskId],
    (err, openLog) => {
      if (err) {
        console.error('Error checking open log on transfer:', err);
        return callback(err);
      }
      if (openLog) {
        const { endTimeIso, durationSeconds: durationSec } = clampSessionTime(openLog.start_time);
        const effectiveUserId = openLog.user_id || fromUserId;
        db.run(
          "UPDATE task_time_logs SET end_time = ?, duration_seconds = ?, user_id = ? WHERE id = ?",
          [endTimeIso, durationSec, effectiveUserId, openLog.id],
          (uErr) => {
            if (uErr) console.error('Error closing open log on transfer:', uErr);
            db.run(
              "UPDATE tasks SET total_active_seconds = COALESCE(total_active_seconds, 0) + ?, timer_status = 'paused', updated_at = ? WHERE id = ?",
              [durationSec, now, taskId],
              (tErr) => {
                if (tErr) console.error('Error updating task total on transfer:', tErr);
                callback(null);
              }
            );
          }
        );
      } else {
        db.run(
          "UPDATE tasks SET timer_status = 'paused', updated_at = ? WHERE id = ? AND timer_status = 'running'",
          [now, taskId],
          () => callback(null)
        );
      }
    }
  );
}

// POST Create task transfer request
router.post('/:id/transfer-request', (req, res) => {
  const taskId = req.params.id;
  const { to_user_id, reason, user_id } = req.body;

  if (!to_user_id) {
    return res.status(400).json({ error: 'Target colleague is required.' });
  }

  getTaskWithUser(taskId, (err, task) => {
    if (err || !task) return res.status(404).json({ error: 'Task not found' });

    const fromUserId = task.user_id;
    const requesterId = user_id || fromUserId;

    // Check requesting user: Senior Designers (George Thomas, Shahana Jabbar, Akhil P Kumar, etc.) have senior direct delegation authority (no approval required, no reason required)
    db.get("SELECT * FROM users WHERE id = ?", [requesterId], (err, requestingUser) => {
      const isSeniorUser = (u, fallbackName = '') => {
        if (!u && !fallbackName) return false;
        const id = u ? Number(u.id) : null;
        if (id && [8, 10, 13].includes(id)) return true; // Akhil: 8, Shahana: 10, George: 13
        const name = (u?.name || fallbackName || '').toLowerCase();
        if (name.includes('george') || name.includes('shahana') || name.includes('akhil')) return true;
        const spec = (u?.specialization || '').toLowerCase();
        if (spec.includes('senior') || spec.includes('lead') || spec.includes('head')) return true;
        return false;
      };

      const isSeniorDirectDelegator = isSeniorUser(requestingUser) ||
        [8, 10, 13].includes(Number(fromUserId)) ||
        isSeniorUser(null, task.user_name);

      if (isSeniorDirectDelegator) {
        // Senior Designer (George Thomas, Shahana Jabbar, Akhil P Kumar) DIRECT TRANSFER:
        // No approval and no reason required. Directly transfer task immediately.
        const now = new Date().toISOString();
        const approverId = requestingUser ? requestingUser.id : (fromUserId || 13);
        const approverName = requestingUser ? requestingUser.name : (task.user_name || 'Senior Designer');
        const finalReason = (reason && reason.trim()) ? reason.trim() : 'Direct Senior Work Delegation';

        // Clear any old pending transfer for this task if it existed
        db.run("DELETE FROM task_transfers WHERE task_id = ? AND status = 'pending'", [taskId], () => {
          const insertStmt = db.prepare(`
            INSERT INTO task_transfers (task_id, from_user_id, to_user_id, reason, status, approved_by_id, response_note, updated_at)
            VALUES (?, ?, ?, ?, 'accepted', ?, 'Direct Senior Transfer (Self-Authorized)', ?)
          `);

          insertStmt.run(taskId, fromUserId, to_user_id, finalReason, approverId, now, function (err) {
            if (err) return res.status(500).json({ error: err.message });
            const transferId = this.lastID;

            // Safely close any active timer session before reassigning task
            closeRunningTimerBeforeTransfer(taskId, fromUserId, () => {
              // Reassign task directly to target colleague and preserve/record Senior Designer as the delegator
              db.run(
                "UPDATE tasks SET user_id = ?, delegated_by_id = ?, timer_status = 'paused', updated_at = ? WHERE id = ?",
                [to_user_id, approverId, now, taskId],
                (err) => {
                  if (err) console.error('Failed to update task user_id for senior direct transfer:', err);

                  getTaskWithUser(taskId, (err, updatedTask) => {
                  const fetchQuery = `
                    SELECT 
                      tr.*, 
                      t.title as task_title, 
                      t.description as task_description,
                      t.task_date as task_date,
                      t.priority as task_priority,
                      t.status as task_status,
                      u_from.name as from_user_name,
                      u_to.name as to_user_name,
                      u_appr.name as approved_by_name,
                      u_appr.role as approved_by_role
                    FROM task_transfers tr
                    JOIN tasks t ON tr.task_id = t.id
                    JOIN users u_from ON tr.from_user_id = u_from.id
                    JOIN users u_to ON tr.to_user_id = u_to.id
                    LEFT JOIN users u_appr ON tr.approved_by_id = u_appr.id
                    WHERE tr.id = ?
                  `;

                  db.get(fetchQuery, [transferId], (err, transferData) => {
                    if (err) return res.status(500).json({ error: err.message });

                    const io = req.app.get('io');
                    if (io) {
                      io.emit('task_updated', updatedTask);
                      io.emit('task_transfer_requested', transferData);
                      io.emit('task_transfer_accepted', {
                        transferId,
                        task: updatedTask,
                        from_user_id: fromUserId || user_id,
                        to_user_id: to_user_id,
                        approver_name: `${approverName} (Senior Designer)`
                      });
                    }

                    res.status(201).json(transferData);
                  });
                });
              }
            );
          });
        });
      });
      return;
    }

      // Standard workflow for all other designers (Requires Front Office / Management approval & mandatory reason)
      if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'Transfer reason is required.' });
      }

      db.get("SELECT id FROM task_transfers WHERE task_id = ? AND status = 'pending'", [taskId], (err, existing) => {
        if (existing) {
          return res.status(400).json({ error: 'A pending transfer request already exists for this task.' });
        }

        const stmt = db.prepare(`
          INSERT INTO task_transfers (task_id, from_user_id, to_user_id, reason, status)
          VALUES (?, ?, ?, ?, 'pending')
        `);

        stmt.run(taskId, fromUserId, to_user_id, reason.trim(), function (err) {
          if (err) return res.status(500).json({ error: err.message });

          const transferId = this.lastID;

          const fetchQuery = `
            SELECT 
              tr.*, 
              t.title as task_title, 
              t.description as task_description,
              t.task_date as task_date,
              t.priority as task_priority,
              t.status as task_status,
              u_from.name as from_user_name,
              u_to.name as to_user_name
            FROM task_transfers tr
            JOIN tasks t ON tr.task_id = t.id
            JOIN users u_from ON tr.from_user_id = u_from.id
            JOIN users u_to ON tr.to_user_id = u_to.id
            WHERE tr.id = ?
          `;

          db.get(fetchQuery, [transferId], (err, transferData) => {
            if (err) return res.status(500).json({ error: err.message });

            const io = req.app.get('io');
            if (io) {
              io.emit('task_transfer_requested', transferData);
            }

            res.status(201).json(transferData);
          });
        });
      });
    });
  });
});

// PUT Respond to task transfer request (Approve/Accept or Decline) - Front Office, Management, & Senior Interior Designer George Thomas
router.put('/transfers/:transferId/respond', (req, res) => {
  const { transferId } = req.params;
  const { action, response_note, user_id, user_role } = req.body; // 'accept' or 'decline'

  if (!['accept', 'decline'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action. Must be accept or decline.' });
  }

  const permittedRoles = ['manager', 'management', 'director', 'developer', 'admin'];

  const executeResponse = (approver) => {
    // Fetch transfer details with sender and recipient department/specialization metadata
    const fetchTransferQuery = `
      SELECT 
        tr.*, 
        t.title as task_title, 
        t.description as task_description,
        u_from.department as from_dept,
        u_from.specialization as from_spec,
        u_from.name as from_user_name,
        u_to.department as to_dept,
        u_to.specialization as to_spec,
        u_to.name as to_user_name
      FROM task_transfers tr
      JOIN tasks t ON tr.task_id = t.id
      JOIN users u_from ON tr.from_user_id = u_from.id
      JOIN users u_to ON tr.to_user_id = u_to.id
      WHERE tr.id = ?
    `;

    db.get(fetchTransferQuery, [transferId], (err, transfer) => {
      if (err) {
        console.error('Error fetching transfer:', err);
        return res.status(500).json({ error: err.message });
      }
      if (!transfer) return res.status(404).json({ error: 'Transfer request not found' });
      if (transfer.status !== 'pending') {
        return res.status(400).json({ error: 'This transfer request has already been processed.' });
      }

      // Check whether approver is management / front office
      const approverRole = (approver?.role || user_role || '').toLowerCase();
      const isManagementStaff = permittedRoles.includes(approverRole);

      // Check whether approver is George Thomas (Senior Interior & Exterior Designer)
      const approverId = approver ? Number(approver.id) : Number(user_id);
      const approverName = (approver?.name || '').toLowerCase();
      const approverSpec = (approver?.specialization || '').toLowerCase();
      const approverDept = (approver?.department || '').toLowerCase();
      const isGeorgeThomasApprover = approverId === 13 || 
        approverName.includes('george') || 
        (approverSpec.includes('senior') && (approverSpec.includes('interior') || approverDept.includes('interior')));

      // Check whether the transfer belongs to Interior & Exterior department
      const fromId = Number(transfer.from_user_id);
      const toId = Number(transfer.to_user_id);
      const fromDept = (transfer.from_dept || '').toLowerCase();
      const toDept = (transfer.to_dept || '').toLowerCase();
      const fromSpec = (transfer.from_spec || '').toLowerCase();
      const toSpec = (transfer.to_spec || '').toLowerCase();

      // Interior & Exterior designers: 12 (Deepthy), 13 (George Thomas), 14 (Gokul), 15 (Sineesh)
      const isInteriorDepartmentTransfer = (
        [12, 13, 14, 15].includes(fromId) ||
        [12, 13, 14, 15].includes(toId) ||
        fromDept.includes('interior') || fromDept.includes('exterior') ||
        toDept.includes('interior') || toDept.includes('exterior') ||
        fromSpec.includes('interior') || fromSpec.includes('exterior') ||
        toSpec.includes('interior') || toSpec.includes('exterior')
      );

      const isAuthorized = isManagementStaff || (isGeorgeThomasApprover && isInteriorDepartmentTransfer);

      if (!isAuthorized) {
        return res.status(403).json({
          error: 'Permission Denied: Task transfer requests can only be permitted and approved by Front Office Managers or Senior Designer George Thomas for Interior & Exterior department tasks.'
        });
      }

      const newStatus = action === 'accept' ? 'accepted' : 'declined';
      const now = new Date().toISOString();
      const approvedById = approver ? approver.id : (user_id || (isGeorgeThomasApprover ? 13 : null));
      const effectiveNote = response_note 
        ? response_note.trim() 
        : (isGeorgeThomasApprover && !isManagementStaff ? 'Approved by Senior Designer George Thomas' : null);

      db.run(
        "UPDATE task_transfers SET status = ?, response_note = ?, approved_by_id = ?, updated_at = ? WHERE id = ?",
        [newStatus, effectiveNote, approvedById, now, transferId],
        function (err) {
          if (err) return res.status(500).json({ error: err.message });

          const approverDisplayName = approver 
            ? (isGeorgeThomasApprover && !isManagementStaff ? `${approver.name} (Senior Interior Designer)` : approver.name)
            : (isGeorgeThomasApprover ? 'George Thomas (Senior Interior Designer)' : 'Front Office Management');

          if (action === 'accept') {
            // Safely close running timer before reassigning task
            closeRunningTimerBeforeTransfer(transfer.task_id, transfer.from_user_id, () => {
              // Reassign task to target colleague and record who transferred it!
              db.run(
                "UPDATE tasks SET user_id = ?, delegated_by_id = ?, timer_status = 'paused', updated_at = ? WHERE id = ?",
                [transfer.to_user_id, transfer.from_user_id, now, transfer.task_id],
                (err) => {
                  if (err) console.error('Failed to update task user_id:', err);

                  getTaskWithUser(transfer.task_id, (err, updatedTask) => {
                    const io = req.app.get('io');
                    if (io) {
                      io.emit('task_updated', updatedTask);
                      io.emit('task_transfer_accepted', {
                        transferId,
                        task: updatedTask,
                        from_user_id: transfer.from_user_id,
                        to_user_id: transfer.to_user_id,
                        approver_name: approverDisplayName
                      });
                    }
                  });
                }
              );
            });
          } else {
            const io = req.app.get('io');
            if (io) {
              io.emit('task_transfer_declined', {
                transferId,
                from_user_id: transfer.from_user_id,
                to_user_id: transfer.to_user_id,
                declined_by_name: approverDisplayName
              });
            }
          }

          // Return updated transfer record
          const fetchQuery = `
            SELECT 
              tr.*, 
              t.title as task_title, 
              t.description as task_description,
              t.task_date as task_date,
              t.priority as task_priority,
              t.status as task_status,
              u_from.name as from_user_name,
              u_to.name as to_user_name,
              u_appr.name as approved_by_name,
              u_appr.role as approved_by_role
            FROM task_transfers tr
            JOIN tasks t ON tr.task_id = t.id
            JOIN users u_from ON tr.from_user_id = u_from.id
            JOIN users u_to ON tr.to_user_id = u_to.id
            LEFT JOIN users u_appr ON tr.approved_by_id = u_appr.id
            WHERE tr.id = ?
          `;

          db.get(fetchQuery, [transferId], (err, updatedTransfer) => {
            res.json(updatedTransfer);
          });
        }
      );
    });
  };

  if (user_id) {
    db.get("SELECT id, name, role, specialization, department FROM users WHERE id = ?", [user_id], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (user) {
        executeResponse(user);
      } else {
        executeResponse({ id: user_id, role: user_role || 'designer' });
      }
    });
  } else {
    executeResponse(null);
  }
});

// PUT Revert / Undo a task transfer decision (back to 'pending' or previous status)
router.put('/transfers/:transferId/revert', (req, res) => {
  const { transferId } = req.params;
  const { prev_status = 'pending' } = req.body;

  db.get("SELECT * FROM task_transfers WHERE id = ?", [transferId], (err, transfer) => {
    if (err || !transfer) return res.status(404).json({ error: 'Transfer request not found' });

    const wasAccepted = transfer.status === 'accepted';
    const now = new Date().toISOString();

    db.run(
      "UPDATE task_transfers SET status = ?, response_note = NULL, approved_by_id = NULL, updated_at = ? WHERE id = ?",
      [prev_status, now, transferId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });

        // If it was accepted, restore original assignee (from_user_id)
        if (wasAccepted) {
          closeRunningTimerBeforeTransfer(transfer.task_id, transfer.to_user_id, () => {
            db.run(
              "UPDATE tasks SET user_id = ?, timer_status = 'paused', updated_at = ? WHERE id = ?",
              [transfer.from_user_id, now, transfer.task_id],
              (err) => {
                if (err) console.error('Failed to revert task user_id:', err);

                getTaskWithUser(transfer.task_id, (err, updatedTask) => {
                  const io = req.app.get('io');
                  if (io) {
                    io.emit('task_updated', updatedTask);
                    io.emit('task_transfer_reverted', { transferId, task: updatedTask });
                  }
                });
              }
            );
          });
        } else {
          const io = req.app.get('io');
          if (io) {
            io.emit('task_transfer_reverted', { transferId });
          }
        }

        const fetchQuery = `
          SELECT 
            tr.*, 
            t.title as task_title, 
            t.description as task_description,
            t.task_date as task_date,
            t.priority as task_priority,
            t.status as task_status,
            u_from.name as from_user_name,
            u_to.name as to_user_name,
            u_appr.name as approved_by_name,
            u_appr.role as approved_by_role
          FROM task_transfers tr
          JOIN tasks t ON tr.task_id = t.id
          JOIN users u_from ON tr.from_user_id = u_from.id
          JOIN users u_to ON tr.to_user_id = u_to.id
          LEFT JOIN users u_appr ON tr.approved_by_id = u_appr.id
          WHERE tr.id = ?
        `;

        db.get(fetchQuery, [transferId], (err, updatedTransfer) => {
          res.json(updatedTransfer);
        });
      }
    );
  });
});

// DELETE Cancel / Undo a task transfer request
router.delete('/transfers/:transferId', (req, res) => {
  const { transferId } = req.params;

  db.get("SELECT * FROM task_transfers WHERE id = ?", [transferId], (err, transfer) => {
    if (err || !transfer) return res.status(404).json({ error: 'Transfer request not found' });

    db.run("DELETE FROM task_transfers WHERE id = ?", [transferId], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('task_transfer_deleted', { transferId, taskId: transfer.task_id });
      }

      res.json({ message: 'Transfer request cancelled / deleted', id: transferId });
    });
  });
});

module.exports = router;
