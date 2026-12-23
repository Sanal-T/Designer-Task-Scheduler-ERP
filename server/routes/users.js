const express = require('express');
const router = express.Router();
const db = require('../database');
const { hash } = require('../services/passwords');
const access = require('../services/access');
const publicUser = require('../services/publicUser');

// Prevent a manager from editing, deleting or resetting a developer account.
router.param('id', (req, res, next, id) => {
  if (!access.enabled || req.staff?.role === 'developer') return next();
  db.get('SELECT role FROM users WHERE id = ?', [id], (err, row) => {
    if (err) return res.sendStatus(500);
    if (row?.role === 'developer') return res.sendStatus(403);
    next();
  });
});

// GET all users
router.get('/', (req, res) => {
  const query = `
    SELECT 
      u.id, u.name, u.role, u.specialization, u.department, u.email, u.phone, 
      u.status, u.reports_to_id, mgr.name as reports_to_name,
      u.last_login_ip, u.last_login_at, u.last_active_at, u.last_device, u.created_at 
    FROM users u
    LEFT JOIN users mgr ON u.reports_to_id = mgr.id
    ORDER BY LOWER(u.name) ASC
  `;
  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    // Enrich with official alphabetical ID & employee code
    const enriched = (rows || []).map((u, idx) => ({
      ...publicUser(u),
      display_id: idx + 1,
      alphabetical_id: idx + 1,
      employee_code: `EMP-${String(idx + 1).padStart(3, '0')}`
    }));
    if (access.enabled && !req.staff) {
      return res.json(enriched.map(({ id, name, role, specialization, department }) => ({ id, name, role, specialization, department })));
    }
    res.json(enriched);
  });
});

// POST new user / employee
router.post('/', (req, res) => {
  const { id, name, role = 'designer', specialization = 'Signage Designer', department, email = '', password, status = 'active', reports_to_id = null } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }

  if (access.enabled && password && (typeof password !== 'string' || password.length < 8)) {
    return res.status(400).json({ error: 'Initial password must be at least 8 characters.' });
  }
  const starter = access.enabled ? require('node:crypto').randomBytes(24).toString('hex') : (role === 'designer' ? '1234' : 'admin123');
  const initialPass = hash(password || starter);
  const finalDept = department || (
    (specialization && (specialization.toLowerCase().includes('interior') || specialization.toLowerCase().includes('exterior')))
      ? 'Interior & Exterior'
      : (role === 'designer' ? 'Signage' : null)
  );

  let query, params;
  if (id) {
    query = "INSERT INTO users (id, name, role, specialization, department, email, password, status, reports_to_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
    params = [id, name.trim(), role, specialization ? specialization.trim() : 'Signage Designer', finalDept, email ? email.trim() : '', initialPass, status, reports_to_id ? Number(reports_to_id) : null];
  } else {
    query = "INSERT INTO users (name, role, specialization, department, email, password, status, reports_to_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    params = [name.trim(), role, specialization ? specialization.trim() : 'Signage Designer', finalDept, email ? email.trim() : '', initialPass, status, reports_to_id ? Number(reports_to_id) : null];
  }

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const insertedId = id || this.lastID;
    db.get("SELECT * FROM users WHERE id = ?", [insertedId], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!user) return res.status(404).json({ error: 'User not found.' });

      const io = req.app.get('io');
      if (io) {
        io.emit('user_updated', publicUser(user));
      }

      res.status(201).json(publicUser(user));
    });
  });
});

// PUT update user profile (including Super-Admin password changes)
router.put('/:id', (req, res) => {
  const userId = req.params.id;
  const { name, role, specialization, department, email, phone, password, status, reports_to_id } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }

  const finalDept = department !== undefined ? department : (
    (specialization && (specialization.toLowerCase().includes('interior') || specialization.toLowerCase().includes('exterior')))
      ? 'Interior & Exterior'
      : (specialization && (specialization.toLowerCase().includes('signage') || specialization.toLowerCase().includes('graphic')))
      ? 'Signage'
      : undefined
  );

  let query = "UPDATE users SET name = ?, specialization = ?, email = ?, status = ?";
  const params = [name.trim(), specialization ? specialization.trim() : 'Staff', email ? email.trim() : '', status || 'active'];

  if (reports_to_id !== undefined) {
    query += ", reports_to_id = ?";
    params.push(reports_to_id ? Number(reports_to_id) : null);
  }

  if (phone !== undefined) {
    query += ", phone = ?";
    params.push(phone ? phone.trim() : null);
  }

  if (finalDept !== undefined) {
    query += ", department = ?";
    params.push(finalDept);
  }

  if (role) {
    query += ", role = ?";
    params.push(role);
  }

  if (password && password.trim()) {
    query += ", password = ?";
    params.push(hash(password.trim()));
  }

  query += " WHERE id = ?";
  params.push(userId);

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    db.get("SELECT * FROM users WHERE id = ?", [userId], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!user) return res.status(404).json({ error: 'User not found.' });

      const io = req.app.get('io');
      if (io) {
        io.emit('user_updated', publicUser(user));
      }

      if (password?.trim() || ['inactive', 'disabled', 'suspended'].includes(user.status?.toLowerCase())) access.revoke(userId);
      for (const session of access.sessions.values()) {
        if (session.id !== Number(userId)) continue;
        if (session.role !== user.role || session.specialization !== user.specialization) {
          access.revoke(userId);
          break;
        }
        session.name = user.name;
        session.department = user.department;
      }
      res.json(publicUser(user));
    });
  });
});

// PUT dedicated Super-Admin password change endpoint
router.put('/:id/password', (req, res) => {
  const userId = req.params.id;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.trim().length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters long.' });
  }

  db.run("UPDATE users SET password = ? WHERE id = ?", [hash(newPassword.trim()), userId], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    db.get("SELECT * FROM users WHERE id = ?", [userId], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!user) return res.status(404).json({ error: 'User not found.' });

      const io = req.app.get('io');
      if (io) {
        io.emit('user_updated', publicUser(user));
      }

      access.revoke(userId);
      res.json({ message: `Password for ${user.name} updated successfully by Developer Admin.`, user: publicUser(user) });
    });
  });
});

// DELETE user profile
router.delete('/:id', (req, res) => {
  const userId = req.params.id;

  db.run("DELETE FROM tasks WHERE user_id = ?", [userId], (err) => {
    if (err) console.error("Error deleting user tasks:", err.message);

    db.run("DELETE FROM users WHERE id = ?", [userId], function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      const io = req.app.get('io');
      if (io) {
        io.emit('user_deleted', { id: Number(userId) });
      }

      access.revoke(userId);
      res.json({ message: 'User profile deleted successfully', id: userId });
    });
  });
});

module.exports = router;
