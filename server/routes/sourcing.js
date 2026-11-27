const express = require('express');
const router = express.Router();
const db = require('../database');
const {
  dispatchTripNotification,
  generateWhatsAppUrl,
  formatTripWhatsAppMessage,
  cleanPhoneNumber
} = require('../services/whatsappService');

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
// ----------------------------------------------------
// 2. VEHICLE FLEET MANAGEMENT ENDPOINTS
// ----------------------------------------------------
router.get('/vehicles', (req, res) => {
  db.all('SELECT * FROM sourcing_vehicles ORDER BY name ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// Fleet Expiry Reminders & Notifications Endpoint (1-Month Advance Reminders)
router.get('/vehicles/reminders', (req, res) => {
  db.all('SELECT * FROM sourcing_vehicles ORDER BY name ASC', [], (err, vehicles) => {
    if (err) return res.status(500).json({ error: err.message });
    const now = new Date();
    const reminders = [];

    (vehicles || []).forEach(v => {
      const checkDoc = (docType, label, expiryDate, docNo = null, provider = null) => {
        let daysRemaining = null;
        let urgency = 'not_set';
        if (expiryDate) {
          const d = new Date(expiryDate);
          if (!isNaN(d.getTime())) {
            const diffMs = d.getTime() - now.getTime();
            daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
            if (daysRemaining < 0) urgency = 'expired';
            else if (daysRemaining <= 30) urgency = 'expiring_soon'; // 1 month advance!
            else if (daysRemaining <= 60) urgency = 'approaching';
            else urgency = 'valid';
          }
        }

        reminders.push({
          vehicle_id: v.id,
          vehicle_name: v.name,
          vehicle_reg_no: v.reg_no,
          doc_type: docType,
          label,
          doc_no: docNo,
          provider: provider,
          expiry_date: expiryDate || null,
          days_remaining: daysRemaining,
          urgency
        });
      };

      checkDoc('rc_validity', 'Registration Validity (RC)', v.rc_expiry, v.rc_number);
      checkDoc('permit', 'Vehicle Permit', v.permit_expiry, v.permit_no);
      checkDoc('road_tax', 'Road Tax Token', v.road_tax_expiry, v.road_tax_no);
      checkDoc('insurance', 'Insurance Policy', v.insurance_expiry, v.insurance_policy_no, v.insurance_provider);
      checkDoc('pollution', 'Pollution (PUCC)', v.pollution_expiry, v.pollution_cert_no);
      checkDoc('fitness', 'Fitness Certificate', v.fitness_expiry, v.fitness_cert_no);
      checkDoc('service', 'Scheduled Maintenance', v.next_service_date);
    });

    reminders.sort((a, b) => {
      const da = a.days_remaining !== null && a.days_remaining !== undefined ? a.days_remaining : 999999;
      const db = b.days_remaining !== null && b.days_remaining !== undefined ? b.days_remaining : 999999;
      return da - db;
    });

    const expiredCount = reminders.filter(r => r.urgency === 'expired').length;
    const expiringSoonCount = reminders.filter(r => r.urgency === 'expiring_soon').length;

    res.json({
      total_reminders: reminders.length,
      expired_count: expiredCount,
      expiring_soon_count: expiringSoonCount,
      reminders
    });
  });
});

// Comprehensive Vehicle Profile with Fuel Logs, Odometer History & Expiry Compliance
router.get('/vehicles/:id/profile', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM sourcing_vehicles WHERE id = ?', [id], (err, vehicle) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

    db.all('SELECT * FROM sourcing_vehicle_fuel_logs WHERE vehicle_id = ? ORDER BY fuel_date DESC, id DESC', [id], (fErr, fuelLogs) => {
      if (fErr) return res.status(500).json({ error: fErr.message });

      db.all('SELECT * FROM sourcing_vehicle_odometer_logs WHERE vehicle_id = ? ORDER BY log_date DESC, id DESC', [id], (oErr, odoLogs) => {
        if (oErr) return res.status(500).json({ error: oErr.message });

        db.all('SELECT * FROM sourcing_driver_allocations WHERE vehicle_id = ? ORDER BY trip_date DESC, id DESC LIMIT 15', [id], (aErr, allocations) => {
          if (aErr) return res.status(500).json({ error: aErr.message });

          // Calculate complete important dates & compliance schedule
          const now = new Date();
          const docs = [
            { type: 'rc_validity', label: 'Registration Validity (RC)', date: vehicle.rc_expiry, no: vehicle.rc_number },
            { type: 'permit', label: 'Vehicle Permit', date: vehicle.permit_expiry, no: vehicle.permit_no },
            { type: 'road_tax', label: 'Road Tax Token', date: vehicle.road_tax_expiry, no: vehicle.road_tax_no },
            { type: 'insurance', label: 'Insurance Policy', date: vehicle.insurance_expiry, no: vehicle.insurance_policy_no, provider: vehicle.insurance_provider },
            { type: 'pollution', label: 'Pollution Certificate (PUCC)', date: vehicle.pollution_expiry, no: vehicle.pollution_cert_no },
            { type: 'fitness', label: 'Fitness Certificate (FC)', date: vehicle.fitness_expiry, no: vehicle.fitness_cert_no },
            { type: 'service_date', label: 'Periodic Service Due Date', date: vehicle.next_service_date }
          ];

          const compliance = docs.map(d => {
            if (!d.date) return { ...d, status: 'missing', days: null };
            const expiry = new Date(d.date);
            const days = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            let status = 'valid';
            if (days < 0) status = 'expired';
            else if (days <= 30) status = 'expiring_soon';
            else if (days <= 60) status = 'approaching';
            return { ...d, days, status };
          });

          // Service km threshold calculation
          if (vehicle.next_service_odometer) {
            const kmRemaining = vehicle.next_service_odometer - (vehicle.current_odometer || 0);
            compliance.push({
              type: 'service_km',
              label: 'Periodic Service Due KM',
              km_target: vehicle.next_service_odometer,
              km_remaining: kmRemaining,
              status: kmRemaining <= 0 ? 'expired' : kmRemaining <= 500 ? 'expiring_soon' : 'valid'
            });
          }

          db.all('SELECT * FROM sourcing_fuel_rates ORDER BY id ASC', [], (rErr, fuelRates) => {
            res.json({
              vehicle,
              fuel_logs: fuelLogs || [],
              odometer_logs: odoLogs || [],
              allocations: allocations || [],
              compliance,
              fuel_rates: fuelRates || []
            });
          });
        });
      });
    });
  });
});

// =========================================================================
// DAILY FUEL RATES (Rates change daily for Petrol, Diesel, EV, etc.)
// =========================================================================

// GET /api/sourcing/fuel-rates
router.get('/fuel-rates', (req, res) => {
  db.all('SELECT * FROM sourcing_fuel_rates ORDER BY id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// POST /api/sourcing/fuel-rates (Update one or batch of daily fuel rates)
router.post('/fuel-rates', (req, res) => {
  const { rates, fuel_type, rate, unit, updated_by } = req.body;
  const user = updated_by || 'Admin';

  if (Array.isArray(rates)) {
    let completed = 0;
    if (rates.length === 0) return res.json({ message: 'No rates to update' });
    
    rates.forEach(r => {
      db.run(
        `INSERT INTO sourcing_fuel_rates (fuel_type, rate, unit, updated_at, updated_by)
         VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?)
         ON CONFLICT(fuel_type) DO UPDATE SET
           rate = excluded.rate,
           unit = excluded.unit,
           updated_at = CURRENT_TIMESTAMP,
           updated_by = excluded.updated_by`,
        [r.fuel_type, Number(r.rate), r.unit || 'L', user],
        () => {
          completed++;
          if (completed === rates.length) {
            broadcastUpdate(req, 'fuel_rates_updated', { updated_by: user });
            db.all('SELECT * FROM sourcing_fuel_rates ORDER BY id ASC', [], (err, rows) => {
              res.json({ message: 'Daily fuel rates updated successfully', rates: rows });
            });
          }
        }
      );
    });
  } else if (fuel_type && rate !== undefined) {
    db.run(
      `INSERT INTO sourcing_fuel_rates (fuel_type, rate, unit, updated_at, updated_by)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?)
       ON CONFLICT(fuel_type) DO UPDATE SET
         rate = excluded.rate,
         unit = excluded.unit,
         updated_at = CURRENT_TIMESTAMP,
         updated_by = excluded.updated_by`,
      [fuel_type, Number(rate), unit || 'L', user],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        broadcastUpdate(req, 'fuel_rates_updated', { fuel_type, rate: Number(rate), updated_by: user });
        db.all('SELECT * FROM sourcing_fuel_rates ORDER BY id ASC', [], (err, rows) => {
          res.json({ message: 'Fuel rate updated', rates: rows });
        });
      }
    );
  } else {
    res.status(400).json({ error: 'Fuel type and rate are required.' });
  }
});

// DELETE /api/sourcing/fuel-rates/:id (Delete fuel type)
router.delete('/fuel-rates/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT fuel_type FROM sourcing_fuel_rates WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Fuel type not found' });

    db.run('DELETE FROM sourcing_fuel_rates WHERE id = ?', [id], function(delErr) {
      if (delErr) return res.status(500).json({ error: delErr.message });
      broadcastUpdate(req, 'fuel_rates_updated', { deleted_id: Number(id), fuel_type: row.fuel_type });
      db.all('SELECT * FROM sourcing_fuel_rates ORDER BY id ASC', [], (rErr, rows) => {
        res.json({ message: `Fuel type '${row.fuel_type}' deleted successfully`, rates: rows || [] });
      });
    });
  });
});

// PATCH /api/sourcing/vehicles/:id/fuel-type (Quickly update vehicle fuel type outside the modal)
router.patch('/vehicles/:id/fuel-type', (req, res) => {
  const { id } = req.params;
  const { fuel_type } = req.body;
  if (!fuel_type) return res.status(400).json({ error: 'Fuel type is required.' });

  db.run('UPDATE sourcing_vehicles SET fuel_type = ? WHERE id = ?', [fuel_type, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'vehicle_updated', { id: Number(id), fuel_type });
    res.json({ message: 'Vehicle fuel type updated', vehicle_id: Number(id), fuel_type });
  });
});

// Add Odometer Reading / Add KM Log
router.post('/vehicles/:id/odometer', (req, res) => {
  const { id } = req.params;
  let { reading, log_date, km_added, logged_by = 'Transport Manager', purpose = 'Routine update', notes } = req.body;

  db.get('SELECT * FROM sourcing_vehicles WHERE id = ?', [id], (err, vehicle) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });

    const currentOdo = vehicle.current_odometer || 0;
    reading = Number(reading) || 0;
    km_added = Number(km_added) || 0;

    if (!reading && km_added > 0) {
      reading = currentOdo + km_added;
    } else if (reading > 0 && km_added <= 0) {
      km_added = Math.max(0, reading - currentOdo);
    }

    if (reading <= 0) {
      return res.status(400).json({ error: 'Valid odometer reading or KM added is required.' });
    }

    const todayDate = log_date || new Date().toISOString().split('T')[0];

    db.run(
      `INSERT INTO sourcing_vehicle_odometer_logs (vehicle_id, log_date, reading, km_added, logged_by, purpose, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, todayDate, reading, km_added, logged_by, purpose, notes || null],
      function(insErr) {
        if (insErr) return res.status(500).json({ error: insErr.message });
        const logId = this.lastID;

        // If reading exceeds current_odometer, update vehicle current_odometer
        const newMaxOdo = Math.max(currentOdo, reading);
        db.run('UPDATE sourcing_vehicles SET current_odometer = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newMaxOdo, id], () => {
          db.get('SELECT * FROM sourcing_vehicle_odometer_logs WHERE id = ?', [logId], (gErr, logRow) => {
            broadcastUpdate(req, 'vehicle_odometer_logged', { vehicle_id: Number(id), log: logRow, new_odometer: newMaxOdo });
            res.status(201).json({ log: logRow, current_odometer: newMaxOdo });
          });
        });
      }
    );
  });
});

// Add Fuel Update with Efficient Mileage Calculation
router.post('/vehicles/:id/fuel', (req, res) => {
  const { id } = req.params;
  const {
    fuel_date,
    odometer_reading,
    liters,
    total_amount,
    price_per_liter,
    is_full_tank = 1,
    station_name = 'IOCL / HPCL Station',
    payment_mode = 'Company Card',
    logged_by = 'Ajeesh Vijayan',
    notes
  } = req.body;

  const odo = Number(odometer_reading);
  const qty = Number(liters);
  const cost = Number(total_amount);

  if (!odo || !qty || !cost || qty <= 0 || cost <= 0) {
    return res.status(400).json({ error: 'Valid Odometer reading, Liters, and Total Amount are required.' });
  }

  const pPerL = Number(price_per_liter) || Math.round((cost / qty) * 100) / 100;
  const dateStr = fuel_date || new Date().toISOString().split('T')[0];

  // Get previous fuel log to calculate mileage (km between fuel fills / liters)
  db.get(
    'SELECT odometer_reading FROM sourcing_vehicle_fuel_logs WHERE vehicle_id = ? ORDER BY odometer_reading DESC, fuel_date DESC, id DESC LIMIT 1',
    [id],
    (prevErr, prevLog) => {
      let kmSinceLast = 0;
      let mileage = 0;
      let costPerKm = 0;

      if (prevLog && prevLog.odometer_reading && odo > prevLog.odometer_reading) {
        kmSinceLast = odo - prevLog.odometer_reading;
        mileage = Math.round((kmSinceLast / qty) * 100) / 100;
        costPerKm = Math.round((cost / kmSinceLast) * 100) / 100;
      }

      db.run(
        `INSERT INTO sourcing_vehicle_fuel_logs
         (vehicle_id, fuel_date, odometer_reading, liters, total_amount, price_per_liter, is_full_tank, station_name, payment_mode, km_since_last_fuel, mileage_km_per_liter, cost_per_km, logged_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, dateStr, odo, qty, cost, pPerL, is_full_tank ? 1 : 0, station_name, payment_mode, kmSinceLast, mileage, costPerKm, logged_by, notes || null],
        function(insErr) {
          if (insErr) return res.status(500).json({ error: insErr.message });
          const newLogId = this.lastID;

          // Also automatically record this as an odometer log checkpoint
          db.run(
            `INSERT INTO sourcing_vehicle_odometer_logs (vehicle_id, log_date, reading, km_added, logged_by, purpose, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id, dateStr, odo, kmSinceLast, logged_by, 'Refueling Checkpoint', `Refueled ${qty}L at ${station_name}`],
            () => {}
          );

          // Re-compute average mileage for this vehicle across all logs where mileage > 0
          db.all(
            'SELECT mileage_km_per_liter, liters, total_amount FROM sourcing_vehicle_fuel_logs WHERE vehicle_id = ?',
            [id],
            (allErr, allLogs) => {
              const validMileageLogs = (allLogs || []).filter(l => l.mileage_km_per_liter > 0);
              const avgMileage = validMileageLogs.length > 0
                ? Math.round((validMileageLogs.reduce((sum, l) => sum + l.mileage_km_per_liter, 0) / validMileageLogs.length) * 100) / 100
                : mileage || 0;
              const totalCost = (allLogs || []).reduce((sum, l) => sum + (l.total_amount || 0), 0);
              const totalLiters = (allLogs || []).reduce((sum, l) => sum + (l.liters || 0), 0);

              db.run(
                `UPDATE sourcing_vehicles SET
                  current_odometer = MAX(COALESCE(current_odometer, 0), ?),
                  avg_mileage = ?,
                  total_fuel_cost = ?,
                  total_fuel_liters = ?,
                  updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [odo, avgMileage, totalCost, totalLiters, id],
                () => {
                  db.get('SELECT * FROM sourcing_vehicle_fuel_logs WHERE id = ?', [newLogId], (gErr, logRow) => {
                    broadcastUpdate(req, 'vehicle_fuel_logged', { vehicle_id: Number(id), log: logRow, avg_mileage: avgMileage });
                    res.status(201).json({ log: logRow, avg_mileage: avgMileage, total_fuel_cost: totalCost });
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

// Delete Fuel Log
router.delete('/vehicles/:vehicleId/fuel/:logId', (req, res) => {
  const { vehicleId, logId } = req.params;
  db.run('DELETE FROM sourcing_vehicle_fuel_logs WHERE id = ? AND vehicle_id = ?', [logId, vehicleId], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    // Recalculate vehicle fuel stats
    db.all(
      'SELECT mileage_km_per_liter, total_amount, liters FROM sourcing_vehicle_fuel_logs WHERE vehicle_id = ?',
      [vehicleId],
      (allErr, allLogs) => {
        const validMileageLogs = (allLogs || []).filter(l => l.mileage_km_per_liter > 0);
        const avgMileage = validMileageLogs.length > 0
          ? Math.round((validMileageLogs.reduce((sum, l) => sum + l.mileage_km_per_liter, 0) / validMileageLogs.length) * 100) / 100
          : 0;
        const totalCost = (allLogs || []).reduce((sum, l) => sum + (l.total_amount || 0), 0);
        const totalLiters = (allLogs || []).reduce((sum, l) => sum + (l.liters || 0), 0);

        db.run(
          'UPDATE sourcing_vehicles SET avg_mileage = ?, total_fuel_cost = ?, total_fuel_liters = ? WHERE id = ?',
          [avgMileage, totalCost, totalLiters, vehicleId],
          () => {
            broadcastUpdate(req, 'vehicle_fuel_deleted', { vehicle_id: Number(vehicleId), log_id: Number(logId) });
            res.json({ message: 'Fuel log deleted', id: Number(logId) });
          }
        );
      }
    );
  });
});

// Delete Odometer Log
router.delete('/vehicles/:vehicleId/odometer/:logId', (req, res) => {
  const { vehicleId, logId } = req.params;
  db.run('DELETE FROM sourcing_vehicle_odometer_logs WHERE id = ? AND vehicle_id = ?', [logId, vehicleId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    broadcastUpdate(req, 'vehicle_odometer_deleted', { vehicle_id: Number(vehicleId), log_id: Number(logId) });
    res.json({ message: 'Odometer log deleted', id: Number(logId) });
  });
});

function format3DModelUrl(url) {
  if (!url || !String(url).trim()) return null;
  const str = String(url).trim();
  const match = str.match(/sketchfab\.com\/(?:3d-models\/[^\/]+-([a-f0-9]{32})|models\/([a-f0-9]{32}))/i);
  if (match) {
    const modelId = match[1] || match[2];
    if (modelId === 'c36bbd35b91f42d5b02d8e8b4e6d7966' || modelId === 'e8a1eed782024ab9936238885d48eb9e') {
      return '/uploads/mahindra_bolero_kl38f9716.glb';
    }
    if (modelId === '97e42c17df95452093aceb7c8680b8b8') {
      return '/uploads/force_traveller_kl03ac9836.glb';
    }
    if (modelId === 'e2427c68f2f14b1aa4abe104cfad6496') {
      return '/uploads/omni_kl05am9853.glb';
    }
    return `https://sketchfab.com/models/${modelId}/embed?autostart=1&transparent=1&ui_controls=0&ui_infos=0&ui_watermark=0&ui_hint=0&ui_theme=dark&ui_stop=0&ui_fade=0&ui_settings=0&ui_help=0&ui_vr=0&ui_fullscreen=0&ui_annotations=0&scrollwheel=0&animation_autoplay=0&ui_animations=0`;
  }
  return str;
}

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage3D = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/models');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.glb';
    const cleanName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    cb(null, `model-${Date.now()}-${cleanName}${ext}`);
  }
});

const upload3D = multer({
  storage: storage3D,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit for 3D assets
});

// Upload 3D Model Asset (e.g. .glb exported from Tripo3D or Blender)
router.post('/vehicles/upload-3d', upload3D.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No 3D model file uploaded' });
  }
  const fileUrl = `/uploads/models/${req.file.filename}`;
  res.json({ success: true, url: fileUrl, filename: req.file.filename });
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
    rc_expiry,
    rc_number,
    permit_expiry,
    permit_no,
    insurance_policy_no,
    insurance_provider,
    insurance_expiry,
    pollution_cert_no,
    pollution_expiry,
    fitness_cert_no,
    fitness_expiry,
    road_tax_no,
    road_tax_expiry,
    next_service_odometer,
    next_service_date,
    assigned_driver_id,
    notes,
    model_3d_url,
    color
  } = req.body;

  if (!name || !reg_no) {
    return res.status(400).json({ error: 'Vehicle Name and Registration Number are required.' });
  }

  const stmt = db.prepare(`
    INSERT INTO sourcing_vehicles (
      name, reg_no, type, fuel_type, status, service_status, current_odometer,
      rc_expiry, rc_number, permit_expiry, permit_no,
      insurance_policy_no, insurance_provider, insurance_expiry,
      pollution_cert_no, pollution_expiry,
      fitness_cert_no, fitness_expiry,
      road_tax_no, road_tax_expiry,
      next_service_odometer, next_service_date,
      assigned_driver_id, notes, model_3d_url, color
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([
    name,
    reg_no.toUpperCase().trim(),
    type,
    fuel_type,
    status,
    service_status,
    current_odometer || 0,
    rc_expiry || null,
    rc_number ? rc_number.trim() : null,
    permit_expiry || null,
    permit_no ? permit_no.trim() : null,
    insurance_policy_no || null,
    insurance_provider || null,
    insurance_expiry || null,
    pollution_cert_no || null,
    pollution_expiry || null,
    fitness_cert_no || null,
    fitness_expiry || null,
    road_tax_no || null,
    road_tax_expiry || null,
    next_service_odometer || null,
    next_service_date || null,
    assigned_driver_id || null,
    notes || null,
    format3DModelUrl(model_3d_url),
    color || 'black'
  ], function(err) {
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
    rc_expiry,
    rc_number,
    permit_expiry,
    permit_no,
    insurance_policy_no,
    insurance_provider,
    insurance_expiry,
    pollution_cert_no,
    pollution_expiry,
    fitness_cert_no,
    fitness_expiry,
    road_tax_no,
    road_tax_expiry,
    next_service_odometer,
    next_service_date,
    assigned_driver_id,
    notes,
    model_3d_url,
    color
  } = req.body;

  db.run(
    `UPDATE sourcing_vehicles SET
      name = COALESCE(?, name),
      reg_no = COALESCE(?, reg_no),
      type = COALESCE(?, type),
      fuel_type = COALESCE(?, fuel_type),
      status = COALESCE(?, status),
      service_status = COALESCE(?, service_status),
      current_odometer = (CASE WHEN ? = 1 THEN ? ELSE current_odometer END),
      rc_expiry = (CASE WHEN ? = 1 THEN ? ELSE rc_expiry END),
      rc_number = (CASE WHEN ? = 1 THEN ? ELSE rc_number END),
      permit_expiry = (CASE WHEN ? = 1 THEN ? ELSE permit_expiry END),
      permit_no = (CASE WHEN ? = 1 THEN ? ELSE permit_no END),
      insurance_policy_no = (CASE WHEN ? = 1 THEN ? ELSE insurance_policy_no END),
      insurance_provider = (CASE WHEN ? = 1 THEN ? ELSE insurance_provider END),
      insurance_expiry = (CASE WHEN ? = 1 THEN ? ELSE insurance_expiry END),
      pollution_cert_no = (CASE WHEN ? = 1 THEN ? ELSE pollution_cert_no END),
      pollution_expiry = (CASE WHEN ? = 1 THEN ? ELSE pollution_expiry END),
      fitness_cert_no = (CASE WHEN ? = 1 THEN ? ELSE fitness_cert_no END),
      fitness_expiry = (CASE WHEN ? = 1 THEN ? ELSE fitness_expiry END),
      road_tax_no = (CASE WHEN ? = 1 THEN ? ELSE road_tax_no END),
      road_tax_expiry = (CASE WHEN ? = 1 THEN ? ELSE road_tax_expiry END),
      next_service_odometer = (CASE WHEN ? = 1 THEN ? ELSE next_service_odometer END),
      next_service_date = (CASE WHEN ? = 1 THEN ? ELSE next_service_date END),
      assigned_driver_id = (CASE WHEN ? = 1 THEN ? ELSE assigned_driver_id END),
      notes = (CASE WHEN ? = 1 THEN ? ELSE notes END),
      model_3d_url = (CASE WHEN ? = 1 THEN ? ELSE model_3d_url END),
      color = COALESCE(?, color),
      updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [
      name,
      reg_no ? reg_no.toUpperCase().trim() : null,
      type,
      fuel_type,
      status,
      service_status,
      current_odometer !== undefined ? 1 : 0,
      current_odometer !== undefined && current_odometer !== '' ? Number(current_odometer) : null,
      rc_expiry !== undefined ? 1 : 0,
      rc_expiry ? rc_expiry.trim() : null,
      rc_number !== undefined ? 1 : 0,
      rc_number ? rc_number.trim() : null,
      permit_expiry !== undefined ? 1 : 0,
      permit_expiry ? permit_expiry.trim() : null,
      permit_no !== undefined ? 1 : 0,
      permit_no ? permit_no.trim() : null,
      insurance_policy_no !== undefined ? 1 : 0,
      insurance_policy_no ? insurance_policy_no.trim() : null,
      insurance_provider !== undefined ? 1 : 0,
      insurance_provider ? insurance_provider.trim() : null,
      insurance_expiry !== undefined ? 1 : 0,
      insurance_expiry ? insurance_expiry.trim() : null,
      pollution_cert_no !== undefined ? 1 : 0,
      pollution_cert_no ? pollution_cert_no.trim() : null,
      pollution_expiry !== undefined ? 1 : 0,
      pollution_expiry ? pollution_expiry.trim() : null,
      fitness_cert_no !== undefined ? 1 : 0,
      fitness_cert_no ? fitness_cert_no.trim() : null,
      fitness_expiry !== undefined ? 1 : 0,
      fitness_expiry ? fitness_expiry.trim() : null,
      road_tax_no !== undefined ? 1 : 0,
      road_tax_no ? road_tax_no.trim() : null,
      road_tax_expiry !== undefined ? 1 : 0,
      road_tax_expiry ? road_tax_expiry.trim() : null,
      next_service_odometer !== undefined ? 1 : 0,
      next_service_odometer !== undefined && next_service_odometer !== '' ? Number(next_service_odometer) : null,
      next_service_date !== undefined ? 1 : 0,
      next_service_date ? next_service_date.trim() : null,
      assigned_driver_id !== undefined ? 1 : 0,
      assigned_driver_id !== undefined && assigned_driver_id !== '' ? Number(assigned_driver_id) : null,
      notes !== undefined ? 1 : 0,
      notes ? notes.trim() : null,
      model_3d_url !== undefined ? 1 : 0,
      model_3d_url && model_3d_url.trim() ? format3DModelUrl(model_3d_url) : null,
      color,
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
    allocated_by_name = 'Ajeesh Vijayan',
    supervised_by_name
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
      expected_return, status, notes, allocated_by_name, supervised_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    allocated_by_name,
    supervised_by_name || null
  ], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;

    // If trip status is 'on_trip', also update driver and vehicle status
    if (status === 'on_trip') {
      if (driver_id) db.run("UPDATE sourcing_drivers SET status = 'on_trip' WHERE id = ?", [driver_id]);
      if (vehicle_id) db.run("UPDATE sourcing_vehicles SET status = 'on_trip' WHERE id = ?", [vehicle_id]);
    }

    db.get('SELECT * FROM sourcing_driver_allocations WHERE id = ?', [insertedId], async (getErr, row) => {
      broadcastUpdate(req, 'allocation_created', row);
      let enriched = row;
      try {
        enriched = await dispatchTripNotification({ trip: row, db, req });
      } catch (notifErr) {
        console.error('Dispatch notification error:', notifErr);
      }
      res.status(201).json(enriched || row);
    });
  });
});

// Endpoint to fetch trips assigned to a specific driver / employee
router.get('/allocations/my-trips', (req, res) => {
  const { userId, userName } = req.query;
  if (!userId && !userName) {
    return res.status(400).json({ error: 'userId or userName required' });
  }

  db.all(`
    SELECT a.*, d.name AS full_driver_name, d.phone AS full_driver_phone
    FROM sourcing_driver_allocations a
    LEFT JOIN sourcing_drivers d ON a.driver_id = d.id
    WHERE (d.user_id = ? OR a.driver_name = ? OR a.driver_name LIKE ?)
    ORDER BY a.trip_date DESC, a.id DESC
  `, [userId || null, userName || '', `%${userName || ''}%`], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// Endpoint to trigger WhatsApp dispatch link & automated notification at any time
router.post('/allocations/:id/whatsapp', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM sourcing_driver_allocations WHERE id = ?', [id], async (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Allocation not found' });
    try {
      const enriched = await dispatchTripNotification({ trip: row, db, req });
      res.json({
        success: true,
        allocation: enriched,
        whatsapp_url: enriched.whatsapp_url,
        whatsapp_short_url: enriched.whatsapp_short_url,
        whatsapp_message: enriched.whatsapp_message
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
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
    allocated_by_name,
    supervised_by_name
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
      supervised_by_name = COALESCE(?, supervised_by_name),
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
      supervised_by_name,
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

      db.get('SELECT * FROM sourcing_driver_allocations WHERE id = ?', [id], async (getErr, row) => {
        broadcastUpdate(req, 'allocation_updated', row);
        let enriched = row;
        try {
          enriched = await dispatchTripNotification({ trip: row, db, req });
        } catch (notifErr) {
          console.error('Dispatch update notification error:', notifErr);
        }
        res.json(enriched || row);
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
        if (!row) return res.status(404).json({ error: 'Purchase Order not found.' });
        broadcastUpdate(req, 'po_updated', row);

        // If marked as received, automatically ensure it is recorded in the purchases list
        if (row.status === 'received') {
          db.get('SELECT id FROM accounts_purchases WHERE purchase_no = ? OR notes LIKE ?', [row.po_no, `%${row.po_no}%`], (pErr, existingP) => {
            if (!existingP) {
              const billDate = new Date().toISOString().split('T')[0];
              const totalAmount = Number(row.estimated_amount) || 0;
              const insSql = `
                INSERT INTO accounts_purchases (
                  purchase_no, vendor_name, vendor_phone, vendor_gst, category, description,
                  amount, paid_amount, payment_status, payment_mode, bill_date, due_date,
                  invoice_no, notes, created_by_name
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `;
              db.run(insSql, [
                row.po_no,
                row.vendor_name,
                row.vendor_phone || '',
                '',
                row.category || 'Raw Materials',
                row.items_summary || '',
                totalAmount,
                0,
                'pending',
                'Bank Transfer',
                billDate,
                row.expected_delivery || '',
                `INV-${row.po_no}`,
                `Auto-recorded on PO delivery receipt (${row.po_no})`,
                row.created_by_name || 'Procurement'
              ], function(insErr) {
                if (!insErr && this.lastID) {
                  db.get('SELECT * FROM accounts_purchases WHERE id = ?', [this.lastID], (newPErr, newP) => {
                    const io = req.app.get('io');
                    if (newP && io) {
                      io.emit('accounts_purchase_created', newP);
                      io.emit('accounts_erp_refresh', { type: 'purchase_created', data: newP });
                    }
                  });
                }
              });
            }
          });
        }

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
