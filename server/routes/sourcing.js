const express = require('express');
const router = express.Router();
const db = require('../database');

// Broadcast helper for real-time WebSocket sync across all connected clients
const broadcastUpdate = (req, eventType, data = {}) => {
  try {
    const io = req.app.get('io');
    if (io) {
      io.emit('sourcing_update', {
        eventType,
        data,
        timestamp: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error('Socket broadcast error (sourcing):', err.message);
  }
};

// ----------------------------------------------------
// 0. SUMMARY KPI METRICS & STATS
// ----------------------------------------------------
router.get('/stats', (req, res) => {
  const stats = {
    drivers: { total: 0, available: 0, on_trip: 0, off_duty: 0, on_leave: 0 },
    vehicles: { total: 0, available: 0, on_trip: 0, maintenance: 0, inactive: 0 },
    allocations: { total: 0, scheduled: 0, on_trip: 0, completed: 0, cancelled: 0 },
    purchaseOrders: { total: 0, draft: 0, placed: 0, in_transit: 0, received: 0, cancelled: 0, totalEstimatedAmount: 0 },
    purchases: { totalCount: 0, totalAmount: 0, paidAmount: 0, pendingAmount: 0 }
  };

  db.all('SELECT status, COUNT(*) AS count FROM sourcing_drivers GROUP BY status', [], (err, dRows) => {
    if (!err && dRows) {
      dRows.forEach(r => {
        stats.drivers[r.status] = r.count;
        stats.drivers.total += r.count;
      });
    }

    db.all('SELECT status, COUNT(*) AS count FROM sourcing_vehicles GROUP BY status', [], (errV, vRows) => {
      if (!errV && vRows) {
        vRows.forEach(r => {
          stats.vehicles[r.status] = r.count;
          stats.vehicles.total += r.count;
        });
      }

      db.all('SELECT status, COUNT(*) AS count FROM sourcing_driver_allocations GROUP BY status', [], (errA, aRows) => {
        if (!errA && aRows) {
          aRows.forEach(r => {
            stats.allocations[r.status] = r.count;
            stats.allocations.total += r.count;
          });
        }

        db.all('SELECT status, COUNT(*) AS count, SUM(estimated_amount) AS sum_amount FROM sourcing_purchase_orders GROUP BY status', [], (errP, pRows) => {
          if (!errP && pRows) {
            pRows.forEach(r => {
              stats.purchaseOrders[r.status] = r.count;
              stats.purchaseOrders.total += r.count;
              stats.purchaseOrders.totalEstimatedAmount += (r.sum_amount || 0);
            });
          }

          db.all('SELECT COUNT(*) AS count, SUM(amount) AS total_amount, SUM(paid_amount) AS paid_amount FROM accounts_purchases', [], (errPur, purRows) => {
            if (!errPur && purRows && purRows[0]) {
              stats.purchases.totalCount = purRows[0].count || 0;
              stats.purchases.totalAmount = purRows[0].total_amount || 0;
              stats.purchases.paidAmount = purRows[0].paid_amount || 0;
              stats.purchases.pendingAmount = Math.max(0, stats.purchases.totalAmount - stats.purchases.paidAmount);
            }
            res.json(stats);
          });
        });
      });
    });
  });
});

// ----------------------------------------------------
// 1. DRIVERS ROSTER ENDPOINTS
// ----------------------------------------------------
router.get('/drivers', (req, res) => {
  db.all('SELECT * FROM sourcing_drivers ORDER BY name ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// Helper to pick primary expiry date from license validity details array
const extractPrimaryExpiry = (validities, fallback) => {
  if (!validities) return fallback || null;
  let parsed = validities;
  if (typeof validities === 'string') {
    try {
      parsed = JSON.parse(validities);
    } catch {
      return fallback || null;
    }
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return fallback || null;
  // Transport (TR) validity is the primary commercial expiry for drivers
  const tr = parsed.find(v => {
    const cat = v.category || v.mode;
    return cat && /TR|TRANSPORT/i.test(cat) && !/NON/i.test(cat) && v.expiry_date;
  });
  if (tr && tr.expiry_date) return tr.expiry_date;
  const firstWithDate = parsed.find(v => v.expiry_date);
  return firstWithDate ? firstWithDate.expiry_date : (fallback || null);
};

router.post('/drivers', (req, res) => {
  let {
    name,
    phone,
    license_no,
    license_expiry,
    license_validities,
    status = 'available',
    emergency_contact,
    emergency_contact_relation,
    blood_group,
    experience_years = 5,
    notes
  } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ error: 'Driver Name and Phone Number are required.' });
  }

  if (emergency_contact && !emergency_contact_relation) {
    const match = emergency_contact.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
    if (match && match[2]) {
      emergency_contact = match[1].trim();
      emergency_contact_relation = match[2].trim();
    }
  }

  if (!license_expiry && license_validities) {
    license_expiry = extractPrimaryExpiry(license_validities, license_expiry);
  }

  const validitiesStr = typeof license_validities === 'object' ? JSON.stringify(license_validities) : (license_validities || null);

  const stmt = db.prepare(`
    INSERT INTO sourcing_drivers (name, phone, license_no, license_expiry, license_validities, status, emergency_contact, emergency_contact_relation, blood_group, experience_years, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    name,
    phone,
    license_no || null,
    license_expiry || null,
    validitiesStr,
    status,
    emergency_contact || null,
    emergency_contact_relation || null,
    blood_group || null,
    experience_years || 5,
    notes || null
  ], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;
    db.get('SELECT * FROM sourcing_drivers WHERE id = ?', [insertedId], (getErr, row) => {
      broadcastUpdate(req, 'driver_created', row);
      res.status(201).json(row);
    });
  });
});

router.put('/drivers/:id', (req, res) => {
  const { id } = req.params;
  let {
    name,
    phone,
    license_no,
    license_expiry,
    license_validities,
    status,
    emergency_contact,
    emergency_contact_relation,
    blood_group,
    experience_years,
    notes
  } = req.body;

  if (emergency_contact && emergency_contact_relation === undefined) {
    const match = emergency_contact.match(/^([^(]+?)(?:\s*\(([^)]+)\))?$/);
    if (match && match[2]) {
      emergency_contact = match[1].trim();
      emergency_contact_relation = match[2].trim();
    }
  }

  if (license_validities !== undefined) {
    if (!license_expiry) {
      license_expiry = extractPrimaryExpiry(license_validities, license_expiry);
    }
  }

  const validitiesStr = license_validities !== undefined 
    ? (typeof license_validities === 'object' ? JSON.stringify(license_validities) : license_validities)
    : null;

  db.run(
    `UPDATE sourcing_drivers SET
      name = COALESCE(?, name),
      phone = COALESCE(?, phone),
      license_no = COALESCE(?, license_no),
      license_expiry = COALESCE(?, license_expiry),
      license_validities = CASE WHEN ? IS NOT NULL THEN ? ELSE license_validities END,
      status = COALESCE(?, status),
      emergency_contact = COALESCE(?, emergency_contact),
      emergency_contact_relation = COALESCE(?, emergency_contact_relation),
      blood_group = COALESCE(?, blood_group),
      experience_years = COALESCE(?, experience_years),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [name, phone, license_no, license_expiry, validitiesStr, validitiesStr, status, emergency_contact, emergency_contact_relation, blood_group, experience_years, notes, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      db.get('SELECT * FROM sourcing_drivers WHERE id = ?', [id], (getErr, row) => {
        broadcastUpdate(req, 'driver_updated', row);
        res.json(row);
      });
    }
  );
});

router.delete('/drivers/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM sourcing_drivers WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'driver_deleted', { id: Number(id) });
    res.json({ message: 'Driver deleted successfully', id: Number(id) });
  });
});

// ----------------------------------------------------
// 2. VEHICLE FLEET MANAGEMENT ENDPOINTS
// ----------------------------------------------------
router.get('/vehicles', (req, res) => {
  db.all('SELECT * FROM sourcing_vehicles ORDER BY name ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

router.post('/vehicles', (req, res) => {
  const {
    name,
    reg_no,
    type = 'Pickup Truck',
    fuel_type = 'Diesel',
    status = 'available',
    service_status = 'Good Condition',
    current_odometer = 0,
    insurance_expiry,
    fitness_expiry,
    pollution_expiry,
    assigned_driver_id,
    notes
  } = req.body;

  if (!name || !reg_no) {
    return res.status(400).json({ error: 'Vehicle Name and Registration Number are required.' });
  }

  const stmt = db.prepare(`
    INSERT INTO sourcing_vehicles (name, reg_no, type, fuel_type, status, service_status, current_odometer, insurance_expiry, fitness_expiry, pollution_expiry, assigned_driver_id, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([name, reg_no.toUpperCase().trim(), type, fuel_type, status, service_status, current_odometer || 0, insurance_expiry || null, fitness_expiry || null, pollution_expiry || null, assigned_driver_id || null, notes || null], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'Registration number already exists.' });
      }
      return res.status(500).json({ error: err.message });
    }
    const insertedId = this.lastID;
    db.get('SELECT * FROM sourcing_vehicles WHERE id = ?', [insertedId], (getErr, row) => {
      broadcastUpdate(req, 'vehicle_created', row);
      res.status(201).json(row);
    });
  });
});

router.put('/vehicles/:id', (req, res) => {
  const { id } = req.params;
  const {
    name,
    reg_no,
    type,
    fuel_type,
    status,
    service_status,
    current_odometer,
    insurance_expiry,
    fitness_expiry,
    pollution_expiry,
    assigned_driver_id,
    notes
  } = req.body;

  db.run(
    `UPDATE sourcing_vehicles SET
      name = COALESCE(?, name),
      reg_no = COALESCE(?, reg_no),
      type = COALESCE(?, type),
      fuel_type = COALESCE(?, fuel_type),
      status = COALESCE(?, status),
      service_status = COALESCE(?, service_status),
      current_odometer = COALESCE(?, current_odometer),
      insurance_expiry = COALESCE(?, insurance_expiry),
      fitness_expiry = COALESCE(?, fitness_expiry),
      pollution_expiry = COALESCE(?, pollution_expiry),
      assigned_driver_id = COALESCE(?, assigned_driver_id),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      name,
      reg_no ? reg_no.toUpperCase().trim() : null,
      type,
      fuel_type,
      status,
      service_status,
      current_odometer,
      insurance_expiry,
      fitness_expiry,
      pollution_expiry,
      assigned_driver_id,
      notes,
      id
    ],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      db.get('SELECT * FROM sourcing_vehicles WHERE id = ?', [id], (getErr, row) => {
        broadcastUpdate(req, 'vehicle_updated', row);
        res.json(row);
      });
    }
  );
});

router.delete('/vehicles/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM sourcing_vehicles WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'vehicle_deleted', { id: Number(id) });
    res.json({ message: 'Vehicle deleted successfully', id: Number(id) });
  });
});

// ----------------------------------------------------
// 3. DRIVER ALLOCATION & TRIP DISPATCH ENDPOINTS
// ----------------------------------------------------
router.get('/allocations', (req, res) => {
  db.all('SELECT * FROM sourcing_driver_allocations ORDER BY trip_date DESC, id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

router.post('/allocations', (req, res) => {
  const {
    allocation_no,
    client_name,
    driver_id,
    driver_name,
    driver_phone,
    vehicle_id,
    vehicle_name,
    vehicle_reg_no,
    purpose,
    pickup_location,
    drop_location,
    trip_date,
    start_time,
    expected_return,
    status = 'scheduled',
    notes,
    allocated_by_name = 'Ajeesh Vijayan'
  } = req.body;

  if (!driver_name || !vehicle_reg_no || !purpose || !trip_date) {
    return res.status(400).json({ error: 'Driver, Vehicle, Purpose, and Trip Date are required.' });
  }

  const generatedNo = allocation_no || `TRIP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const stmt = db.prepare(`
    INSERT INTO sourcing_driver_allocations (
      allocation_no, client_name, driver_id, driver_name, driver_phone,
      vehicle_id, vehicle_name, vehicle_reg_no, purpose,
      pickup_location, drop_location, trip_date, start_time,
      expected_return, status, notes, allocated_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    generatedNo,
    client_name || null,
    driver_id || null,
    driver_name,
    driver_phone || null,
    vehicle_id || null,
    vehicle_name,
    vehicle_reg_no,
    purpose,
    pickup_location || null,
    drop_location || null,
    trip_date,
    start_time || null,
    expected_return || null,
    status,
    notes || null,
    allocated_by_name
  ], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;

    // If trip status is 'on_trip', also update driver and vehicle status
    if (status === 'on_trip') {
      if (driver_id) db.run("UPDATE sourcing_drivers SET status = 'on_trip' WHERE id = ?", [driver_id]);
      if (vehicle_id) db.run("UPDATE sourcing_vehicles SET status = 'on_trip' WHERE id = ?", [vehicle_id]);
    }

    db.get('SELECT * FROM sourcing_driver_allocations WHERE id = ?', [insertedId], (getErr, row) => {
      broadcastUpdate(req, 'allocation_created', row);
      res.status(201).json(row);
    });
  });
});

router.put('/allocations/:id', (req, res) => {
  const { id } = req.params;
  const {
    allocation_no,
    client_name,
    driver_id,
    driver_name,
    driver_phone,
    vehicle_id,
    vehicle_name,
    vehicle_reg_no,
    purpose,
    pickup_location,
    drop_location,
    trip_date,
    start_time,
    expected_return,
    status,
    notes,
    allocated_by_name
  } = req.body;

  db.run(
    `UPDATE sourcing_driver_allocations SET
      allocation_no = COALESCE(?, allocation_no),
      client_name = COALESCE(?, client_name),
      driver_id = COALESCE(?, driver_id),
      driver_name = COALESCE(?, driver_name),
      driver_phone = COALESCE(?, driver_phone),
      vehicle_id = COALESCE(?, vehicle_id),
      vehicle_name = COALESCE(?, vehicle_name),
      vehicle_reg_no = COALESCE(?, vehicle_reg_no),
      purpose = COALESCE(?, purpose),
      pickup_location = COALESCE(?, pickup_location),
      drop_location = COALESCE(?, drop_location),
      trip_date = COALESCE(?, trip_date),
      start_time = COALESCE(?, start_time),
      expected_return = COALESCE(?, expected_return),
      status = COALESCE(?, status),
      notes = COALESCE(?, notes),
      allocated_by_name = COALESCE(?, allocated_by_name),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      allocation_no,
      client_name,
      driver_id,
      driver_name,
      driver_phone,
      vehicle_id,
      vehicle_name,
      vehicle_reg_no,
      purpose,
      pickup_location,
      drop_location,
      trip_date,
      start_time,
      expected_return,
      status,
      notes,
      allocated_by_name,
      id
    ],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });

      // If status changed to completed or cancelled, reset driver & vehicle to available if they were on_trip
      if (status === 'completed' || status === 'cancelled') {
        if (driver_id) {
          db.run("UPDATE sourcing_drivers SET status = 'available' WHERE id = ? AND status = 'on_trip'", [driver_id]);
        }
        if (vehicle_id) {
          db.run("UPDATE sourcing_vehicles SET status = 'available' WHERE id = ? AND status = 'on_trip'", [vehicle_id]);
        }
      } else if (status === 'on_trip') {
        if (driver_id) db.run("UPDATE sourcing_drivers SET status = 'on_trip' WHERE id = ?", [driver_id]);
        if (vehicle_id) db.run("UPDATE sourcing_vehicles SET status = 'on_trip' WHERE id = ?", [vehicle_id]);
      }

      db.get('SELECT * FROM sourcing_driver_allocations WHERE id = ?', [id], (getErr, row) => {
        broadcastUpdate(req, 'allocation_updated', row);
        res.json(row);
      });
    }
  );
});

router.delete('/allocations/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM sourcing_driver_allocations WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'allocation_deleted', { id: Number(id) });
    res.json({ message: 'Allocation deleted successfully', id: Number(id) });
  });
});

// ----------------------------------------------------
// 4. SOURCING PURCHASE ORDERS (PO) ENDPOINTS
// ----------------------------------------------------
router.get('/purchase-orders', (req, res) => {
  db.all('SELECT * FROM sourcing_purchase_orders ORDER BY order_date DESC, id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

router.post('/purchase-orders', (req, res) => {
  const {
    po_no,
    vendor_name,
    vendor_phone,
    vendor_address,
    category = 'Raw Materials',
    items_summary,
    estimated_amount = 0,
    order_date,
    expected_delivery,
    status = 'placed',
    payment_terms = 'Credit 30 Days',
    notes,
    created_by_name = 'Ajeesh Vijayan'
  } = req.body;

  if (!vendor_name || !items_summary || !order_date) {
    return res.status(400).json({ error: 'Vendor Name, Items Summary, and Order Date are required.' });
  }

  const generatedNo = po_no || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

  const stmt = db.prepare(`
    INSERT INTO sourcing_purchase_orders (
      po_no, vendor_name, vendor_phone, vendor_address, category,
      items_summary, estimated_amount, order_date, expected_delivery,
      status, payment_terms, notes, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    generatedNo,
    vendor_name,
    vendor_phone || null,
    vendor_address || null,
    category,
    items_summary,
    Number(estimated_amount) || 0,
    order_date,
    expected_delivery || null,
    status,
    payment_terms,
    notes || null,
    created_by_name
  ], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(400).json({ error: 'Purchase Order number already exists.' });
      }
      return res.status(500).json({ error: err.message });
    }
    const insertedId = this.lastID;
    db.get('SELECT * FROM sourcing_purchase_orders WHERE id = ?', [insertedId], (getErr, row) => {
      broadcastUpdate(req, 'po_created', row);
      res.status(201).json(row);
    });
  });
});

router.put('/purchase-orders/:id', (req, res) => {
  const { id } = req.params;
  const {
    po_no,
    vendor_name,
    vendor_phone,
    vendor_address,
    category,
    items_summary,
    estimated_amount,
    order_date,
    expected_delivery,
    status,
    payment_terms,
    notes,
    created_by_name
  } = req.body;

  db.run(
    `UPDATE sourcing_purchase_orders SET
      po_no = COALESCE(?, po_no),
      vendor_name = COALESCE(?, vendor_name),
      vendor_phone = COALESCE(?, vendor_phone),
      vendor_address = COALESCE(?, vendor_address),
      category = COALESCE(?, category),
      items_summary = COALESCE(?, items_summary),
      estimated_amount = COALESCE(?, estimated_amount),
      order_date = COALESCE(?, order_date),
      expected_delivery = COALESCE(?, expected_delivery),
      status = COALESCE(?, status),
      payment_terms = COALESCE(?, payment_terms),
      notes = COALESCE(?, notes),
      created_by_name = COALESCE(?, created_by_name),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      po_no,
      vendor_name,
      vendor_phone,
      vendor_address,
      category,
      items_summary,
      estimated_amount !== undefined ? Number(estimated_amount) : null,
      order_date,
      expected_delivery,
      status,
      payment_terms,
      notes,
      created_by_name,
      id
    ],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      db.get('SELECT * FROM sourcing_purchase_orders WHERE id = ?', [id], (getErr, row) => {
        broadcastUpdate(req, 'po_updated', row);
        res.json(row);
      });
    }
  );
});

router.delete('/purchase-orders/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM sourcing_purchase_orders WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'po_deleted', { id: Number(id) });
    res.json({ message: 'Purchase Order deleted successfully', id: Number(id) });
  });
});

// ----------------------------------------------------
// 5. MATERIAL PURCHASES & INVOICES (Direct Bridge to Accounts ERP)
// ----------------------------------------------------
router.get('/purchases', (req, res) => {
  db.all('SELECT * FROM accounts_purchases ORDER BY bill_date DESC, id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

router.post('/purchases', (req, res) => {
  const {
    purchase_no,
    vendor_name,
    vendor_phone,
    vendor_gst,
    category = 'Raw Materials',
    description,
    amount = 0,
    paid_amount = 0,
    payment_status = 'pending',
    payment_mode = 'Bank Transfer',
    bill_date,
    due_date,
    invoice_no,
    notes,
    created_by_name = 'Ajeesh Vijayan'
  } = req.body;

  if (!vendor_name || !amount || !bill_date) {
    return res.status(400).json({ error: 'Vendor Name, Amount, and Bill Date are required.' });
  }

  const generatedNo = purchase_no || `PUR-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

  const stmt = db.prepare(`
    INSERT INTO accounts_purchases (
      purchase_no, vendor_name, vendor_phone, vendor_gst, category,
      description, amount, paid_amount, payment_status, payment_mode,
      bill_date, due_date, invoice_no, notes, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    generatedNo,
    vendor_name,
    vendor_phone || null,
    vendor_gst || null,
    category,
    description || null,
    Number(amount) || 0,
    Number(paid_amount) || 0,
    payment_status,
    payment_mode,
    bill_date,
    due_date || null,
    invoice_no || null,
    notes || null,
    created_by_name
  ], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;
    db.get('SELECT * FROM accounts_purchases WHERE id = ?', [insertedId], (getErr, row) => {
      broadcastUpdate(req, 'purchase_created', row);
      res.status(201).json(row);
    });
  });
});

router.put('/purchases/:id', (req, res) => {
  const { id } = req.params;
  const {
    vendor_name,
    vendor_phone,
    vendor_gst,
    category,
    description,
    amount,
    paid_amount,
    payment_status,
    payment_mode,
    bill_date,
    due_date,
    invoice_no,
    notes
  } = req.body;

  db.run(
    `UPDATE accounts_purchases SET
      vendor_name = COALESCE(?, vendor_name),
      vendor_phone = COALESCE(?, vendor_phone),
      vendor_gst = COALESCE(?, vendor_gst),
      category = COALESCE(?, category),
      description = COALESCE(?, description),
      amount = COALESCE(?, amount),
      paid_amount = COALESCE(?, paid_amount),
      payment_status = COALESCE(?, payment_status),
      payment_mode = COALESCE(?, payment_mode),
      bill_date = COALESCE(?, bill_date),
      due_date = COALESCE(?, due_date),
      invoice_no = COALESCE(?, invoice_no),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      vendor_name,
      vendor_phone,
      vendor_gst,
      category,
      description,
      amount !== undefined ? Number(amount) : null,
      paid_amount !== undefined ? Number(paid_amount) : null,
      payment_status,
      payment_mode,
      bill_date,
      due_date,
      invoice_no,
      notes,
      id
    ],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      db.get('SELECT * FROM accounts_purchases WHERE id = ?', [id], (getErr, row) => {
        broadcastUpdate(req, 'purchase_updated', row);
        res.json(row);
      });
    }
  );
});

router.delete('/purchases/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_purchases WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'purchase_deleted', { id: Number(id) });
    res.json({ message: 'Purchase record deleted successfully', id: Number(id) });
  });
});

module.exports = router;
