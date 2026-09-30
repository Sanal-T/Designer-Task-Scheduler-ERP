const express = require('express');
const router = express.Router();
const db = require('../database');

// Helper to get formatted task with user details and all time logs
function getTaskWithUser(taskId, callback) {
  const query = `
    SELECT t.*, 
           u.name as user_name, u.specialization as user_specialization,
           mgr.name as assigned_by_name, mgr.specialization as assigned_by_role
    FROM tasks t 
    JOIN users u ON t.user_id = u.id 
    LEFT JOIN users mgr ON t.assigned_by_id = mgr.id
    WHERE t.id = ?
  `;
  db.get(query, [taskId], (err, task) => {
    if (err || !task) return callback(err, task);
    db.all(
      "SELECT * FROM task_time_logs WHERE task_id = ? ORDER BY id ASC",
      [taskId],
      (lErr, logs) => {
        task.time_logs = logs || [];
        callback(null, task);
      }
    );
  });
}

// GET tasks with optional filters
router.get('/', (req, res) => {
  const { user_id, assigned_by_id, date, status } = req.query;
  let query = `
    SELECT t.*, 
           u.name as user_name, u.specialization as user_specialization,
           mgr.name as assigned_by_name, mgr.specialization as assigned_by_role
    FROM tasks t 
    JOIN users u ON t.user_id = u.id 
    LEFT JOIN users mgr ON t.assigned_by_id = mgr.id
    WHERE 1=1
  `;
  const params = [];

  if (user_id) {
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

  query += " ORDER BY t.task_date DESC, t.id DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    // Efficiently map all time logs into tasks
    db.all("SELECT * FROM task_time_logs ORDER BY id ASC", [], (lErr, allLogs) => {
      const logMap = {};
      if (allLogs) {
        allLogs.forEach(log => {
          if (!logMap[log.task_id]) logMap[log.task_id] = [];
          logMap[log.task_id].push(log);
        });
      }
      rows.forEach(t => {
        t.time_logs = logMap[t.id] || [];
      });
      res.json(rows);
    });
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

  if (user_id) {
    query += " AND l.user_id = ?";
    params.push(user_id);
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
    JOIN users u ON l.user_id = u.id
    WHERE l.task_id = ?
    ORDER BY l.id ASC
  `;
  db.all(query, [taskId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// PUT update activity type or notes on an individual session log
router.put('/logs/:logId', (req, res) => {
  const logId = req.params.logId;
  const { activity_type, notes } = req.body;

  if (!activity_type && notes === undefined) {
    return res.status(400).json({ error: 'activity_type or notes required' });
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

  query += updates.join(', ') + ' WHERE id = ?';
  params.push(logId);

  db.run(query, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Session log not found' });

    db.get('SELECT * FROM task_time_logs WHERE id = ?', [logId], (gErr, updatedLog) => {
      if (gErr) return res.status(500).json({ error: gErr.message });

      const io = req.app.get('io');
      if (io && updatedLog) {
        getTaskWithUser(updatedLog.task_id, (tErr, updatedTask) => {
          if (!tErr && updatedTask) {
            io.emit('task_updated', updatedTask);
          }
        });
      }
      res.json(updatedLog);
    });
  });
});

// POST new task (or restore deleted task)
router.post('/', (req, res) => {
  const { id, user_id, assigned_by_id = null, title, description, priority = 'medium', task_date, deadline_at = null, is_midday = 0, status = 'pending', timer_status = 'idle', total_active_seconds = 0 } = req.body;

  if (!user_id || !title || !task_date) {
    return res.status(400).json({ error: 'User ID, title, and task_date are required' });
  }

  let query, params;
  if (id) {
    query = `
      INSERT INTO tasks (id, user_id, assigned_by_id, title, description, priority, task_date, deadline_at, is_midday, status, timer_status, total_active_seconds) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    params = [id, user_id, assigned_by_id || null, title.trim(), description ? description.trim() : '', priority, task_date, deadline_at || null, is_midday ? 1 : 0, status || 'pending', timer_status || 'idle', total_active_seconds || 0];
  } else {
    query = `
      INSERT INTO tasks (user_id, assigned_by_id, title, description, priority, task_date, deadline_at, is_midday, status, timer_status, total_active_seconds) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    params = [user_id, assigned_by_id || null, title.trim(), description ? description.trim() : '', priority, task_date, deadline_at || null, is_midday ? 1 : 0, status || 'pending', timer_status || 'idle', total_active_seconds || 0];
  }

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const newTaskId = id || this.lastID;
    getTaskWithUser(newTaskId, (err, task) => {
      if (err) return res.status(500).json({ error: err.message });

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

    const now = new Date().toISOString();

    if (action === 'start') {
      const firstStartedAt = task.first_started_at || now;
      const activity = activity_type || 'Design Work';

      // Close any previous open session log just in case
      db.run(
        "UPDATE task_time_logs SET end_time = ? WHERE task_id = ? AND end_time IS NULL",
        [now, taskId],
        () => {
          // Create new work session log with activity type
          db.run(
            "INSERT INTO task_time_logs (task_id, user_id, start_time, activity_type, notes) VALUES (?, ?, ?, ?, ?)",
            [taskId, task.user_id, now, activity, notes || null],
            (logErr) => {
              if (logErr) console.error('Error inserting task_time_log:', logErr.message);

              // Update task timer status with UTC ISO timestamp now
              db.run(
                "UPDATE tasks SET timer_status = 'running', first_started_at = ?, updated_at = ? WHERE id = ?",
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
        }
      );
    } else if (action === 'pause' || action === 'stop_work' || action === 'stop' || action === 'complete') {
      const isCompleteAction = action === 'stop' || action === 'complete';

      // Find open session log and calculate session duration
      db.get(
        "SELECT * FROM task_time_logs WHERE task_id = ? AND end_time IS NULL ORDER BY id DESC LIMIT 1",
        [taskId],
        (sErr, session) => {
          let sessionDuration = 0;
          if (session && session.start_time) {
            const startMs = new Date(session.start_time).getTime();
            const endMs = new Date(now).getTime();
            sessionDuration = Math.max(0, Math.floor((endMs - startMs) / 1000));
          }

          // Close active session log and update notes / activity type if provided
          db.run(
            `UPDATE task_time_logs 
             SET end_time = ?, 
                 duration_seconds = ?,
                 activity_type = COALESCE(?, activity_type),
                 notes = COALESCE(?, notes)
             WHERE task_id = ? AND end_time IS NULL`,
            [now, sessionDuration, activity_type || null, notes || null, taskId],
            () => {
              const newTotalActiveSeconds = (task.total_active_seconds || 0) + sessionDuration;
              const newTimerStatus = isCompleteAction ? 'stopped' : 'paused';
              const newStatus = isCompleteAction ? 'completed' : (task.status === 'completed' ? 'completed' : 'pending');
              const completedAt = isCompleteAction ? now : task.completed_at;

              db.run(
                `UPDATE tasks 
                 SET timer_status = ?, 
                     status = ?, 
                     total_active_seconds = ?, 
                     completed_at = ?, 
                     updated_at = ? 
                 WHERE id = ?`,
                [newTimerStatus, newStatus, newTotalActiveSeconds, completedAt, now, taskId],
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

// PUT update full task details (complete edit task for managers & designers)
router.put('/:id', (req, res) => {
  const taskId = req.params.id;
  const { user_id, title, description, priority, task_date, deadline_at, is_midday, status } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Task title is required' });
  }

  getTaskWithUser(taskId, (err, existingTask) => {
    if (err || !existingTask) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const newUserId = user_id ? Number(user_id) : existingTask.user_id;
    const newTitle = title.trim();
    const newDesc = description !== undefined ? (description ? description.trim() : '') : existingTask.description;
    const newPriority = priority || existingTask.priority;
    const newTaskDate = task_date || existingTask.task_date;
    const newDeadlineAt = deadline_at !== undefined ? (deadline_at || null) : existingTask.deadline_at;
    const newIsMidday = isMidday !== undefined ? (isMidday ? 1 : 0) : existingTask.is_midday;
    const newStatus = status || existingTask.status;
    const now = new Date().toISOString();

    const query = `
      UPDATE tasks 
      SET user_id = ?, title = ?, description = ?, priority = ?, task_date = ?, deadline_at = ?, is_midday = ?, status = ?, updated_at = ?
      WHERE id = ?
    `;

    db.run(query, [newUserId, newTitle, newDesc, newPriority, newTaskDate, newDeadlineAt, newIsMidday, newStatus, now, taskId], function (err) {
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
        db.get("SELECT total_active_seconds FROM tasks WHERE id = ?", [taskId], (tErr, row) => {
          const newTotalSecs = ((row && row.total_active_seconds) || 0) + sessionDuration;
          const query = `
            UPDATE tasks 
            SET status = ?, reason = ?, completed_at = ?, timer_status = ?, total_active_seconds = ?, updated_at = ? 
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
    res.json(rows);
  });
});

// POST Create task transfer request
router.post('/:id/transfer-request', (req, res) => {
  const taskId = req.params.id;
  const { to_user_id, reason } = req.body;

  if (!to_user_id || !reason || !reason.trim()) {
    return res.status(400).json({ error: 'Target colleague and transfer reason are required.' });
  }

  getTaskWithUser(taskId, (err, task) => {
    if (err || !task) return res.status(404).json({ error: 'Task not found' });

    const fromUserId = task.user_id;

    // Check if there is already a pending transfer request for this task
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

// PUT Respond to task transfer request (Approve/Accept or Decline) - Front Office & Management Only
router.put('/transfers/:transferId/respond', (req, res) => {
  const { transferId } = req.params;
  const { action, response_note, user_id, user_role } = req.body; // 'accept' or 'decline'

  if (!['accept', 'decline'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action. Must be accept or decline.' });
  }

  const permittedRoles = ['manager', 'management', 'director', 'developer'];

  const executeResponse = (approver) => {
    // If approver role is known, ensure it belongs to management / front office
    if (approver && !permittedRoles.includes(approver.role.toLowerCase())) {
      return res.status(403).json({
        error: 'Permission Denied: Task transfer requests can only be permitted and approved by Front Office Managers or Management staff.'
      });
    }

    db.get("SELECT * FROM task_transfers WHERE id = ?", [transferId], (err, transfer) => {
      if (err || !transfer) return res.status(404).json({ error: 'Transfer request not found' });
      if (transfer.status !== 'pending') {
        return res.status(400).json({ error: 'This transfer request has already been processed.' });
      }

      const newStatus = action === 'accept' ? 'accepted' : 'declined';
      const now = new Date().toISOString();
      const approvedById = approver ? approver.id : (user_id || null);

      db.run(
        "UPDATE task_transfers SET status = ?, response_note = ?, approved_by_id = ?, updated_at = ? WHERE id = ?",
        [newStatus, response_note ? response_note.trim() : null, approvedById, now, transferId],
        function (err) {
          if (err) return res.status(500).json({ error: err.message });

          if (action === 'accept') {
            // Reassign task to target colleague!
            db.run(
              "UPDATE tasks SET user_id = ?, updated_at = ? WHERE id = ?",
              [transfer.to_user_id, now, transfer.task_id],
              (err) => {
                if (err) console.error('Failed to update task user_id:', err);

                getTaskWithUser(transfer.task_id, (err, updatedTask) => {
                  const io = req.app.get('io');
                  if (io) {
                    io.emit('task_updated', updatedTask);
                    io.emit('task_transfer_accepted', {
                      transferId,
                      task: updatedTask,
                      approver_name: approver ? approver.name : 'Front Office Management'
                    });
                  }
                });
              }
            );
          } else {
            const io = req.app.get('io');
            if (io) {
              io.emit('task_transfer_declined', {
                transferId,
                declined_by_name: approver ? approver.name : 'Front Office Management'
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
    db.get("SELECT id, name, role FROM users WHERE id = ?", [user_id], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (user) {
        executeResponse(user);
      } else {
        executeResponse({ id: user_id, role: user_role || 'designer' });
      }
    });
  } else if (user_role) {
    if (!permittedRoles.includes(user_role.toLowerCase())) {
      return res.status(403).json({
        error: 'Permission Denied: Task transfer requests can only be permitted and approved by Front Office Managers or Management staff.'
      });
    }
    executeResponse(null);
  } else {
    executeResponse(null);
  }
});

module.exports = router;
