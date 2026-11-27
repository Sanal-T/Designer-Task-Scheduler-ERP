const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { setCachedOrgStructure } = require('../services/reportingHierarchyService');

// Helper to load factory default structure
function getDefaultOrgStructure() {
  try {
    const defaultPath = path.resolve(__dirname, '../defaultOrgStructure.json');
    if (fs.existsSync(defaultPath)) {
      return JSON.parse(fs.readFileSync(defaultPath, 'utf8'));
    }
  } catch (err) {
    console.error('Error loading defaultOrgStructure.json:', err);
  }
  return {
    name: "INTER EXT PVT LTD",
    board: {
      title: "DIRECTORS",
      leader: "Manoj P M",
      role: "director",
      designation: "Managing Director",
      directReports: []
    },
    operationalHeads: [],
    divisions: {
      interior_exterior: { id: "interior_exterior", title: "INTERIOR & EXTERIOR DEPARTMENT", head: "Pratheesh K S", branches: [] },
      signage: { id: "signage", title: "SIGNAGE DEPARTMENT", head: "Shinod N T", branches: [] }
    }
  };
}

// GET /api/org-structure
router.get('/', (req, res) => {
  db.get("SELECT data, updated_at, updated_by FROM company_org_structure WHERE structure_key = 'primary_hierarchy'", [], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (row && row.data) {
      try {
        const parsed = JSON.parse(row.data);
        return res.json({
          ...parsed,
          _meta: {
            updated_at: row.updated_at,
            updated_by: row.updated_by
          }
        });
      } catch (parseErr) {
        console.error('Failed to parse stored org structure, using default:', parseErr);
      }
    }

    // Not found in DB -> Seed from default
    const defaultData = getDefaultOrgStructure();
    const dataStr = JSON.stringify(defaultData);
    db.run(
      "INSERT INTO company_org_structure (structure_key, data, updated_by) VALUES ('primary_hierarchy', ?, 'System Seed')",
      [dataStr],
      (insertErr) => {
        if (insertErr) {
          console.error('Failed to seed default org structure:', insertErr);
        }
        res.json(defaultData);
      }
    );
  });
});

// PUT /api/org-structure - Save complete modified org structure
router.put('/', (req, res) => {
  const payload = req.body;
  const structureData = payload.data ? payload.data : payload;
  const updatedBy = payload.updated_by || req.body.updated_by || 'Management';

  if (!structureData || typeof structureData !== 'object' || !structureData.board) {
    return res.status(400).json({ error: 'Invalid organizational structure payload. Must contain board hierarchy.' });
  }

  // Remove meta fields before storing
  const toStore = { ...structureData };
  delete toStore._meta;
  const dataStr = JSON.stringify(toStore);

  const query = `
    INSERT INTO company_org_structure (structure_key, data, updated_by, updated_at) 
    VALUES ('primary_hierarchy', ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(structure_key) DO UPDATE SET 
      data = excluded.data, 
      updated_by = excluded.updated_by, 
      updated_at = CURRENT_TIMESTAMP
  `;

  db.run(query, [dataStr, updatedBy], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    setCachedOrgStructure(toStore);
    const io = req.app.get('io');
    if (io) {
      io.emit('org_structure_updated', toStore);
    }

    res.json({
      success: true,
      message: 'Organizational structure saved successfully',
      data: toStore
    });
  });
});

// POST /api/org-structure/reset - Reset to official default hierarchy
router.post('/reset', (req, res) => {
  const defaultData = getDefaultOrgStructure();
  const dataStr = JSON.stringify(defaultData);

  const query = `
    INSERT INTO company_org_structure (structure_key, data, updated_by, updated_at) 
    VALUES ('primary_hierarchy', ?, 'Factory Reset', CURRENT_TIMESTAMP)
    ON CONFLICT(structure_key) DO UPDATE SET 
      data = excluded.data, 
      updated_by = 'Factory Reset', 
      updated_at = CURRENT_TIMESTAMP
  `;

  db.run(query, [dataStr], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    setCachedOrgStructure(defaultData);
    const io = req.app.get('io');
    if (io) {
      io.emit('org_structure_updated', defaultData);
    }

    res.json({
      success: true,
      message: 'Organizational structure reset to default successfully',
      data: defaultData
    });
  });
});

module.exports = router;
