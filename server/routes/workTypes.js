const express = require('express');
const router = express.Router();
const db = require('../database');

// Helper to fetch all work types in alphabetical order
const getAllWorkTypes = (callback) => {
  db.all("SELECT name FROM work_types ORDER BY name COLLATE NOCASE ASC", [], (err, rows) => {
    if (err) return callback(err);
    const types = (rows || []).map(r => r.name);
    callback(null, types);
  });
};

// GET all work types (strictly alphabetical order)
router.get('/', (req, res) => {
  getAllWorkTypes((err, types) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(types);
  });
});

// POST add a new work type
router.post('/', (req, res) => {
  let { name } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Valid work type name is required.' });
  }

  name = name.trim();

  // Insert or ignore if duplicate exists (case-insensitive)
  db.run("INSERT OR IGNORE INTO work_types (name) VALUES (?)", [name], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    getAllWorkTypes((fetchErr, allTypes) => {
      if (fetchErr) return res.status(500).json({ error: fetchErr.message });

      const io = req.app.get('io');
      if (io) io.emit('work_types_updated', allTypes);

      res.status(201).json({
        success: true,
        work_type: name,
        work_types: allTypes
      });
    });
  });
});

// PUT edit/rename an existing work type
router.put('/', (req, res) => {
  let { oldName, newName } = req.body;
  if (!oldName || !newName || typeof oldName !== 'string' || typeof newName !== 'string') {
    return res.status(400).json({ error: 'Both oldName and newName are required.' });
  }

  oldName = oldName.trim();
  newName = newName.trim();

  if (!oldName || !newName) {
    return res.status(400).json({ error: 'Work type names cannot be empty.' });
  }

  // Update in work_types table
  db.run("UPDATE work_types SET name = ? WHERE name = ? COLLATE NOCASE", [newName, oldName], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    // Also update existing task time logs so historical intervals stay synced
    db.run("UPDATE task_time_logs SET activity_type = ? WHERE activity_type = ?", [newName, oldName], () => {});

    getAllWorkTypes((fetchErr, allTypes) => {
      if (fetchErr) return res.status(500).json({ error: fetchErr.message });

      const io = req.app.get('io');
      if (io) io.emit('work_types_updated', allTypes);

      res.json({
        success: true,
        oldName,
        newName,
        work_types: allTypes
      });
    });
  });
});

// DELETE a work type from the list
router.delete('/:name', (req, res) => {
  const name = decodeURIComponent(req.params.name).trim();
  if (!name) {
    return res.status(400).json({ error: 'Work type name is required.' });
  }

  db.run("DELETE FROM work_types WHERE name = ? COLLATE NOCASE", [name], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    getAllWorkTypes((fetchErr, allTypes) => {
      if (fetchErr) return res.status(500).json({ error: fetchErr.message });

      const io = req.app.get('io');
      if (io) io.emit('work_types_updated', allTypes);

      res.json({
        success: true,
        deleted: name,
        work_types: allTypes
      });
    });
  });
});

module.exports = router;
