const express = require('express');
const router = express.Router();
const db = require('../database');

// Helper to get formatted task with user details
function getTaskWithUser(taskId, callback) {
  const query = `
    SELECT t.*, u.name as user_name 
    FROM tasks t 
    JOIN users u ON t.user_id = u.id 
    WHERE t.id = ?
  `;
  db.get(query, [taskId], callback);
}

// GET tasks with optional filters
router.get('/', (req, res) => {
  const { user_id, date, status } = req.query;
  let query = `
    SELECT t.*, u.name as user_name 
    FROM tasks t 
    JOIN users u ON t.user_id = u.id 
    WHERE 1=1
  `;
  const params = [];

  if (user_id) {
    query += " AND t.user_id = ?";
    params.push(user_id);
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
    res.json(rows);
  });
});

// POST new task
router.post('/', (req, res) => {
  const { user_id, title, description, priority = 'medium', task_date, is_midday = 0 } = req.body;

  if (!user_id || !title || !task_date) {
    return res.status(400).json({ error: 'User ID, title, and task_date are required' });
  }

  const query = `
    INSERT INTO tasks (user_id, title, description, priority, task_date, is_midday, status) 
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `;

  db.run(query, [user_id, title.trim(), description ? description.trim() : '', priority, task_date, is_midday ? 1 : 0], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const newTaskId = this.lastID;
    getTaskWithUser(newTaskId, (err, task) => {
      if (err) return res.status(500).json({ error: err.message });

      // Emit socket event to clients
      const io = req.app.get('io');
      if (io) {
        io.emit('task_created', task);
      }

      res.status(201).json(task);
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

  const updatedReason = status === 'incomplete' ? reason.trim() : (status === 'completed' ? null : null);
  const query = `
    UPDATE tasks 
    SET status = ?, reason = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `;

  db.run(query, [status, updatedReason, taskId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    getTaskWithUser(taskId, (err, task) => {
      if (err) return res.status(500).json({ error: err.message });

      // Emit socket event to clients
      const io = req.app.get('io');
      if (io) {
        io.emit('task_updated', task);
      }

      res.json(task);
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

module.exports = router;
