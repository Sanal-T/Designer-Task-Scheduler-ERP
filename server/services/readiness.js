const db = require('../database');

module.exports = function readiness(req, res) {
  db.get('SELECT u.id, e.drop_reason, c.id, t.id FROM users u LEFT JOIN enquiries_register e ON FALSE LEFT JOIN complaints_register c ON FALSE LEFT JOIN tasks t ON FALSE LIMIT 1', [], err => {
    if (err) return res.status(503).json({ status: 'unavailable' });
    res.json({ status: 'ready' });
  });
};
