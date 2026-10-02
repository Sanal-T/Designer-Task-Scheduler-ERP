const express = require('express');
const router = express.Router();
const db = require('../database');

// GET all work types (strictly alphabetical order)
router.get('/', (req, res) => {
  db.all("SELECT name FROM work_types ORDER BY name COLLATE NOCASE ASC", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    const types = (rows || []).map(r => r.name);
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
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    // Retrieve full updated list sorted alphabetically
    db.all("SELECT name FROM work_types ORDER BY name COLLATE NOCASE ASC", [], (fetchErr, rows) => {
      if (fetchErr) {
        return res.status(500).json({ error: fetchErr.message });
      }

      const allTypes = (rows || []).map(r => r.name);

      // Real-time broadcast to all connected designers and management
      const io = req.app.get('io');
      if (io) {
        io.emit('work_types_updated', allTypes);
      }

      res.status(201).json({
        success: true,
        work_type: name,
        work_types: allTypes
      });
    });
  });
});

module.exports = router;
