const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../database');

// Work Confirmed Attachments Storage (Supports ANY file format: CAD, CDR, AI, PSD, PDF, XLSX, images, ZIP, etc.)
const workUploadsDir = path.join(__dirname, '../uploads/work_confirmed');
if (!fs.existsSync(workUploadsDir)) {
  fs.mkdirSync(workUploadsDir, { recursive: true });
}

const workStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, workUploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '';
    const safeBaseName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_\-\.]/g, '_').slice(0, 60);
    cb(null, `${safeBaseName}-${uniqueSuffix}${ext}`);
  }
});

// Disallow heavy raw source / CAD / 3D files (.dwg, .dxf, .cdr, .ai, .eps, .psd, .stl, .step, .stp, etc.)
const DISALLOWED_HEAVY_EXTENSIONS = [
  '.dwg', '.dxf',
  '.cdr',
  '.ai', '.eps',
  '.psd',
  '.stl', '.step', '.stp', '.obj', '.nc', '.ply'
];

const uploadWorkFiles = multer({
  storage: workStorage,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB limit per file
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (DISALLOWED_HEAVY_EXTENSIONS.includes(ext)) {
      return cb(new Error(`Heavy source format (${ext}) is not supported. Please upload PDF, images, or documents instead.`));
    }
    cb(null, true);
  }
});

// =========================================================
// 1. PURCHASE DETAILS ENDPOINTS
// =========================================================

// GET all purchases with optional filtering & search
router.get('/purchases', (req, res) => {
  const { status, category, search } = req.query;
  let query = 'SELECT * FROM accounts_purchases WHERE 1=1';
  const params = [];

  if (status && status !== 'all') {
    query += ' AND payment_status = ?';
    params.push(status);
  }
  if (category && category !== 'all') {
    query += ' AND category = ?';
    params.push(category);
  }
  if (search && search.trim()) {
    query += ' AND (vendor_name LIKE ? OR purchase_no LIKE ? OR invoice_no LIKE ? OR description LIKE ? OR purchase_destination LIKE ? OR site_name LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term, term, term);
  }

  query += ' ORDER BY bill_date DESC, id DESC';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const formatted = (rows || []).map((r) => {
      try {
        r.payment_history = typeof r.payment_history === 'string' ? JSON.parse(r.payment_history || '[]') : (r.payment_history || []);
      } catch (e) {
        r.payment_history = [];
      }
      return r;
    });
    res.json(formatted);
  });
});

// POST create new purchase record
router.post('/purchases', (req, res) => {
  const {
    purchase_no,
    vendor_name,
    vendor_phone = '',
    vendor_gst = '',
    category = 'Raw Materials',
    purchase_destination,
    site_name,
    description = '',
    amount = 0,
    paid_amount = 0,
    payment_status = 'pending',
    payment_mode = 'Bank Transfer',
    bill_date,
    due_date = '',
    invoice_no = '',
    bill_file_url = '',
    notes = '',
    payment_history,
    created_by_id,
    created_by_name = ''
  } = req.body;

  if (!vendor_name || !vendor_name.trim()) {
    return res.status(400).json({ error: 'Vendor name is required' });
  }
  if (purchase_destination != null && !['Site', 'Store'].includes(purchase_destination)) {
    return res.status(400).json({ error: 'Choose Site or Store.' });
  }
  const siteName = typeof site_name === 'string' ? site_name.trim() : '';
  if (purchase_destination === 'Site' && (!siteName || siteName.length > 200)) {
    return res.status(400).json({ error: 'Enter a site name (up to 200 characters).' });
  }

  const generatedNo = purchase_no || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const finalStatus = payment_status || (Number(paid_amount) >= Number(amount) ? 'paid' : (Number(paid_amount) > 0 ? 'partial' : 'pending'));

  let historyJson = '[]';
  if (payment_history) {
    historyJson = typeof payment_history === 'string' ? payment_history : JSON.stringify(payment_history);
  } else if (Number(paid_amount) > 0) {
    historyJson = JSON.stringify([{
      id: `pay_${Date.now()}`,
      amount: Number(paid_amount),
      date: bill_date || new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
      payment_mode: payment_mode || 'Bank Transfer',
      invoice_no: invoice_no || '',
      notes: notes || 'Initial Payment',
      paid_by: created_by_name || 'Accounts Staff',
      remaining_balance: Math.max(0, (Number(amount) || 0) - (Number(paid_amount) || 0))
    }]);
  }

  const sql = `
    INSERT INTO accounts_purchases (
      purchase_no, vendor_name, vendor_phone, vendor_gst, category, description, purchase_destination, site_name,
      amount, paid_amount, payment_status, payment_mode, bill_date, due_date,
      invoice_no, bill_file_url, notes, payment_history, created_by_id, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    generatedNo, vendor_name.trim(), vendor_phone, vendor_gst, category, description,
    purchase_destination ?? null, purchase_destination === 'Site' ? siteName : null,
    Number(amount) || 0, Number(paid_amount) || 0, finalStatus, payment_mode,
    bill_date || new Date().toISOString().split('T')[0], due_date,
    invoice_no, bill_file_url, notes, historyJson, created_by_id, created_by_name
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_purchases WHERE id = ?', [this.lastID], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      try {
        row.payment_history = typeof row.payment_history === 'string' ? JSON.parse(row.payment_history || '[]') : (row.payment_history || []);
      } catch (e) {
        row.payment_history = [];
      }

      const io = req.app.get('io');
      if (io) io.emit('accounts_purchase_created', row);

      res.status(201).json(row);
    });
  });
});

// PUT update purchase (e.g. record payment, update status, details)
router.put('/purchases/:id', (req, res) => {
  const { id } = req.params;
  const {
    purchase_no,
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
    notes,
    payment_history
  } = req.body;

  const finalStatus = payment_status || (Number(paid_amount) >= Number(amount) ? 'paid' : (Number(paid_amount) > 0 ? 'partial' : 'pending'));
  const historyJson = payment_history !== undefined 
    ? (typeof payment_history === 'string' ? payment_history : JSON.stringify(payment_history))
    : null;

  const sql = `
    UPDATE accounts_purchases SET
      purchase_no = COALESCE(?, purchase_no),
      vendor_name = COALESCE(?, vendor_name),
      vendor_phone = COALESCE(?, vendor_phone),
      vendor_gst = COALESCE(?, vendor_gst),
      category = COALESCE(?, category),
      description = COALESCE(?, description),
      amount = COALESCE(?, amount),
      paid_amount = COALESCE(?, paid_amount),
      payment_status = ?,
      payment_mode = COALESCE(?, payment_mode),
      bill_date = COALESCE(?, bill_date),
      due_date = COALESCE(?, due_date),
      invoice_no = COALESCE(?, invoice_no),
      notes = COALESCE(?, notes),
      payment_history = COALESCE(?, payment_history),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    purchase_no, vendor_name, vendor_phone, vendor_gst, category, description,
    amount !== undefined ? Number(amount) : null,
    paid_amount !== undefined ? Number(paid_amount) : null,
    finalStatus, payment_mode, bill_date, due_date, invoice_no, notes, historyJson, id
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_purchases WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      try {
        row.payment_history = typeof row.payment_history === 'string' ? JSON.parse(row.payment_history || '[]') : (row.payment_history || []);
      } catch (e) {
        row.payment_history = [];
      }

      const io = req.app.get('io');
      if (io) io.emit('accounts_purchase_updated', row);

      res.json(row);
    });
  });
});

// Edit bill details without replacing the payment ledger.
router.put('/purchases/:id/details', (req, res) => {
  const { vendor_name, vendor_phone = '', category, description = '', invoice_no = '', bill_date,
    purchase_destination, site_name, amount } = req.body;
  const total = Number(amount);
  const siteName = typeof site_name === 'string' ? site_name.trim() : '';
  const destination = purchase_destination || null;
  if (typeof vendor_name !== 'string' || !vendor_name.trim() ||
      typeof category !== 'string' || !category.trim() ||
      (bill_date != null && !/^\d{4}-\d{2}-\d{2}$/.test(bill_date)) ||
      amount == null || amount === '' || !Number.isFinite(total) || total < 0 ||
      (destination !== null && !['Site', 'Store'].includes(destination)) ||
      (destination === 'Site' && (!siteName || siteName.length > 200))) {
    return res.status(400).json({ error: 'Enter valid purchase details and a site name when Site is selected.' });
  }
  db.run(`UPDATE accounts_purchases SET
    vendor_name = ?, vendor_phone = ?, category = ?, description = ?, invoice_no = ?, bill_date = COALESCE(?, bill_date),
    purchase_destination = ?, site_name = ?, amount = ?,
    payment_status = CASE WHEN COALESCE(paid_amount, 0) >= ? THEN 'paid'
      WHEN COALESCE(paid_amount, 0) > 0 THEN 'partial' ELSE 'pending' END,
    updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND COALESCE(paid_amount, 0) <= ?`,
    [vendor_name.trim(), vendor_phone, category.trim(), description, invoice_no, bill_date ?? null,
      destination, destination === 'Site' ? siteName : null, total, total, req.params.id, total],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      if (!this.changes) return res.status(409).json({ error: 'Purchase unavailable or total is below the recorded payments.' });
      db.get('SELECT * FROM accounts_purchases WHERE id = ?', [req.params.id], (getErr, row) => {
        if (getErr) return res.status(500).json({ error: getErr.message });
        if (!row) return res.status(404).json({ error: 'Purchase not found.' });
        try {
          row.payment_history = typeof row.payment_history === 'string' ? JSON.parse(row.payment_history || '[]') : (row.payment_history || []);
        } catch { row.payment_history = []; }
        req.app.get('io')?.emit('accounts_purchase_updated', row);
        res.json(row);
      });
    });
});

// DELETE purchase
router.delete('/purchases/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_purchases WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (!this.changes) return res.status(404).json({ error: 'Purchase not found.' });

    const io = req.app.get('io');
    if (io) io.emit('accounts_purchase_deleted', { id: Number(id) });

    res.json({ message: 'Purchase deleted successfully', id: Number(id) });
  });
});

// =========================================================
// 1.1 PURCHASE ORDERS (PO) ENDPOINTS
// =========================================================

// GET all purchase orders
router.get('/purchase-orders', (req, res) => {
  db.all('SELECT * FROM sourcing_purchase_orders ORDER BY order_date DESC, id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// POST create purchase order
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
    created_by_name = 'Accounts & Finance'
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
      const io = req.app.get('io');
      if (io) {
        io.emit('sourcing_update', { eventType: 'po_created', data: row });
        io.emit('accounts_erp_refresh', { type: 'purchase_order_created', data: row });
      }
      res.status(201).json(row);
    });
  });
});

// PUT update purchase order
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

        const io = req.app.get('io');
        if (io) {
          io.emit('sourcing_update', { eventType: 'po_updated', data: row });
          io.emit('accounts_erp_refresh', { type: 'purchase_order_updated', data: row });
        }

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

// DELETE purchase order
router.delete('/purchase-orders/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM sourcing_purchase_orders WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const io = req.app.get('io');
    if (io) {
      io.emit('sourcing_update', { eventType: 'po_deleted', data: { id: Number(id) } });
      io.emit('accounts_erp_refresh', { type: 'purchase_order_deleted', data: { id: Number(id) } });
    }
    res.json({ message: 'Purchase Order deleted successfully', id: Number(id) });
  });
});

// POST convert purchase order to accounts purchase invoice
router.post('/purchase-orders/:id/convert-to-purchase', (req, res) => {
  const { id } = req.params;
  const { invoice_no, paid_amount = 0, payment_mode = 'Bank Transfer', notes = '' } = req.body;

  db.get('SELECT * FROM sourcing_purchase_orders WHERE id = ?', [id], (err, po) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!po) return res.status(404).json({ error: 'Purchase Order not found.' });

    const generatedPurchaseNo = po.po_no || `PO-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const finalInvoiceNo = invoice_no || `INV-${String(Date.now()).slice(-6)}`;
    const totalAmount = Number(po.estimated_amount) || 0;
    const paid = Number(paid_amount) || 0;
    const paymentStatus = paid >= totalAmount ? 'paid' : (paid > 0 ? 'partial' : 'pending');

    const sql = `
      INSERT INTO accounts_purchases (
        purchase_no, vendor_name, vendor_phone, vendor_gst, category, description,
        amount, paid_amount, payment_status, payment_mode, bill_date, due_date,
        invoice_no, notes, created_by_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const billDate = new Date().toISOString().split('T')[0];
    const poNotes = `Converted from Purchase Order ${po.po_no}. ${notes || po.notes || ''}`.trim();

    db.run(sql, [
      generatedPurchaseNo,
      po.vendor_name,
      po.vendor_phone || '',
      '',
      po.category || 'Raw Materials',
      po.items_summary || '',
      totalAmount,
      paid,
      paymentStatus,
      payment_mode,
      billDate,
      po.expected_delivery || '',
      finalInvoiceNo,
      poNotes,
      po.created_by_name || 'Accounts'
    ], function(insertErr) {
      if (insertErr) return res.status(500).json({ error: insertErr.message });

      const purchaseId = this.lastID;
      // Also update PO status to received
      db.run('UPDATE sourcing_purchase_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', ['received', id], () => {
        db.get('SELECT * FROM accounts_purchases WHERE id = ?', [purchaseId], (getErr, row) => {
          const io = req.app.get('io');
          if (io) {
            io.emit('accounts_purchase_created', row);
            io.emit('accounts_erp_refresh', { type: 'purchase_created', data: row });
            io.emit('sourcing_update', { eventType: 'po_converted', data: { po_id: id, purchase: row } });
          }
          res.status(201).json({ message: 'Purchase Order converted to Purchase Invoice successfully', purchase: row });
        });
      });
    });
  });
});



// =========================================================
// 2. WORK CONFIRMED ENDPOINTS
// =========================================================

// GET all work confirmed records
router.get('/work-confirmed', (req, res) => {
  const { status, category, search } = req.query;
  let query = 'SELECT * FROM accounts_work_confirmed WHERE 1=1';
  const params = [];

  if (status && status !== 'all') {
    query += ' AND billing_status = ?';
    params.push(status);
  }
  if (category && category !== 'all') {
    query += ' AND project_category = ?';
    params.push(category);
  }
  if (search && search.trim()) {
    query += ' AND (project_name LIKE ? OR client_name LIKE ? OR confirmed_quotation_no LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    db.all('SELECT * FROM accounts_work_confirmed_files ORDER BY id DESC', [], (fErr, allFiles) => {
      const filesByWork = {};
      (allFiles || []).forEach(f => {
        if (!filesByWork[f.work_id]) filesByWork[f.work_id] = [];
        filesByWork[f.work_id].push(f);
      });

      const formatted = (rows || []).map(r => {
        try {
          r.bills = JSON.parse(r.bills_info || '[]');
        } catch (e) {
          r.bills = [];
        }
        r.files = filesByWork[r.id] || [];
        return r;
      });
      res.json(formatted);
    });
  });
});

// POST create new work confirmed project
router.post('/work-confirmed', (req, res) => {
  const {
    project_name,
    client_name,
    client_phone = '',
    client_email = '',
    project_category = 'Signage',
    confirmed_design_info = '',
    confirmed_quotation_no = '',
    quotation_amount = 0,
    advance_received = 0,
    bills_info = '[]',
    designer_assigned = '',
    production_status = 'Confirmed / In Progress',
    notes = '',
    created_by_id,
    created_by_name = ''
  } = req.body;

  if (!project_name || !client_name) {
    return res.status(400).json({ error: 'Project name and Client name are required' });
  }

  const qAmt = Number(quotation_amount) || 0;
  const adv = Number(advance_received) || 0;
  const bal = Math.max(0, qAmt - adv);

  let billingStatus = 'advance_pending';
  if (adv >= qAmt && qAmt > 0) billingStatus = 'fully_paid';
  else if (adv > 0) billingStatus = 'advance_paid';

  const stringifiedBills = typeof bills_info === 'string' ? bills_info : JSON.stringify(bills_info || []);

  const sql = `
    INSERT INTO accounts_work_confirmed (
      project_name, client_name, client_phone, client_email, project_category,
      confirmed_design_info, confirmed_quotation_no, quotation_amount, advance_received,
      balance_amount, billing_status, bills_info, designer_assigned, production_status,
      notes, created_by_id, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    project_name.trim(), client_name.trim(), client_phone, client_email, project_category,
    confirmed_design_info, confirmed_quotation_no, qAmt, adv, bal, billingStatus,
    stringifiedBills, designer_assigned, production_status, notes, created_by_id, created_by_name
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_work_confirmed WHERE id = ?', [this.lastID], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      try { row.bills = JSON.parse(row.bills_info || '[]'); } catch (e) { row.bills = []; }

      const io = req.app.get('io');
      if (io) io.emit('accounts_work_confirmed_created', row);

      res.status(201).json(row);
    });
  });
});

// PUT update confirmed project (advance, bills, status, etc.)
router.put('/work-confirmed/:id', (req, res) => {
  const { id } = req.params;
  const {
    project_name,
    client_name,
    client_phone,
    client_email,
    project_category,
    confirmed_design_info,
    confirmed_quotation_no,
    quotation_amount,
    advance_received,
    balance_amount,
    billing_status,
    bills_info,
    designer_assigned,
    production_status,
    notes
  } = req.body;

  db.get('SELECT * FROM accounts_work_confirmed WHERE id = ?', [id], (getErr, existing) => {
    if (getErr) return res.status(500).json({ error: getErr.message });
    if (!existing) return res.status(404).json({ error: 'Project not found' });

    const finalQuotation = quotation_amount !== undefined ? Number(quotation_amount) : Number(existing.quotation_amount || 0);
    const finalAdvance = advance_received !== undefined ? Number(advance_received) : Number(existing.advance_received || 0);
    const computedBal = balance_amount !== undefined ? Number(balance_amount) : Math.max(0, finalQuotation - finalAdvance);

    let computedStatus = billing_status || existing.billing_status;
    if (!billing_status) {
      if (finalAdvance >= finalQuotation && finalQuotation > 0) computedStatus = 'fully_paid';
      else if (finalAdvance > 0) computedStatus = 'partially_billed';
      else computedStatus = 'advance_pending';
    }

    let stringifiedBills = existing.bills_info || '[]';
    if (bills_info !== undefined) {
      if (typeof bills_info === 'string') {
        stringifiedBills = bills_info;
      } else {
        stringifiedBills = JSON.stringify(bills_info || []);
      }
    }

    const sql = `
      UPDATE accounts_work_confirmed SET
        project_name = COALESCE(?, project_name),
        client_name = COALESCE(?, client_name),
        client_phone = COALESCE(?, client_phone),
        client_email = COALESCE(?, client_email),
        project_category = COALESCE(?, project_category),
        confirmed_design_info = COALESCE(?, confirmed_design_info),
        confirmed_quotation_no = COALESCE(?, confirmed_quotation_no),
        quotation_amount = ?,
        advance_received = ?,
        balance_amount = ?,
        billing_status = ?,
        bills_info = ?,
        designer_assigned = COALESCE(?, designer_assigned),
        production_status = COALESCE(?, production_status),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    const params = [
      project_name !== undefined ? project_name : null,
      client_name !== undefined ? client_name : null,
      client_phone !== undefined ? client_phone : null,
      client_email !== undefined ? client_email : null,
      project_category !== undefined ? project_category : null,
      confirmed_design_info !== undefined ? confirmed_design_info : null,
      confirmed_quotation_no !== undefined ? confirmed_quotation_no : null,
      finalQuotation,
      finalAdvance,
      computedBal,
      computedStatus,
      stringifiedBills,
      designer_assigned !== undefined ? designer_assigned : null,
      production_status !== undefined ? production_status : null,
      notes !== undefined ? notes : null,
      id
    ];

    db.run(sql, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get('SELECT * FROM accounts_work_confirmed WHERE id = ?', [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        try { row.bills = JSON.parse(row.bills_info || '[]'); } catch (e) { row.bills = []; }

        db.all('SELECT * FROM accounts_work_confirmed_files WHERE work_id = ? ORDER BY id DESC', [id], (fErr, fRows) => {
          row.files = fRows || [];

          const io = req.app.get('io');
          if (io) io.emit('accounts_work_confirmed_updated', row);

          res.json(row);
        });
      });
    });
  });
});

// DELETE work confirmed
router.delete('/work-confirmed/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_work_confirmed WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) io.emit('accounts_work_confirmed_deleted', { id: Number(id) });

    res.json({ message: 'Project removed successfully', id: Number(id) });
  });
});

// GET all files for a specific work confirmed project folder
router.get('/work-confirmed/:id/files', (req, res) => {
  const { id } = req.params;
  db.all('SELECT * FROM accounts_work_confirmed_files WHERE work_id = ? ORDER BY id DESC', [id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// POST upload files to work confirmed folder (Lightweight formats: PDF, Images, Office Docs, ZIP)
router.post('/work-confirmed/:id/files', (req, res) => {
  uploadWorkFiles.array('files', 20)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }

    const { id } = req.params;
    const { category = 'other', description = '', uploaded_by_id, uploaded_by_name = '', job_card_no = '', job_card_date = '', job_card_notes = '' } = req.body || {};
    if (job_card_no && job_card_no.trim()) {
      db.run('UPDATE accounts_work_confirmed SET job_card_no = ?, job_card_date = COALESCE(NULLIF(?, ""), job_card_date), job_card_notes = COALESCE(NULLIF(?, ""), job_card_notes), updated_at = CURRENT_TIMESTAMP WHERE id = ?', [job_card_no.trim(), job_card_date ? job_card_date.trim() : null, job_card_notes ? job_card_notes.trim() : null, Number(id)]);
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files provided for upload' });
    }

  const validCategory = ['design', 'quotation', 'bill', 'other', 'job_card'].includes(category) ? category : 'other';
  const insertedFiles = [];
  let completed = 0;
  let hasError = null;

  const stmt = `
    INSERT INTO accounts_work_confirmed_files (
      work_id, category, original_name, stored_filename, file_url,
      file_size, mime_type, description, uploaded_by_id, uploaded_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  req.files.forEach((file) => {
    const fileUrl = `/uploads/work_confirmed/${file.filename}`;
    const params = [
      Number(id),
      validCategory,
      file.originalname,
      file.filename,
      fileUrl,
      file.size || 0,
      file.mimetype || 'application/octet-stream',
      (description || '').trim(),
      uploaded_by_id ? Number(uploaded_by_id) : null,
      (uploaded_by_name || 'Staff').trim()
    ];

    db.run(stmt, params, function (err) {
      if (err) {
        hasError = err;
      } else {
        insertedFiles.push({
          id: this.lastID,
          work_id: Number(id),
          category: validCategory,
          original_name: file.originalname,
          stored_filename: file.filename,
          file_url: fileUrl,
          file_size: file.size || 0,
          mime_type: file.mimetype || 'application/octet-stream',
          description: (description || '').trim(),
          uploaded_by_id: uploaded_by_id ? Number(uploaded_by_id) : null,
          uploaded_by_name: (uploaded_by_name || 'Staff').trim(),
          created_at: new Date().toISOString()
        });
      }

      completed++;
      if (completed === req.files.length) {
        if (hasError && insertedFiles.length === 0) {
          return res.status(500).json({ error: hasError.message });
        }

        const io = req.app.get('io');
        if (io) {
          io.emit('accounts_work_file_uploaded', { work_id: Number(id), files: insertedFiles });
        }

        res.status(201).json({ success: true, count: insertedFiles.length, files: insertedFiles });
      }
    });
  });
  });
});


// PATCH update Job Card number, date, and notes
router.patch('/work-confirmed/:id/job-card', (req, res) => {
  const { id } = req.params;
  const { job_card_no, job_card_date, job_card_notes } = req.body;

  const query = `
    UPDATE accounts_work_confirmed SET
      job_card_no = ?,
      job_card_date = ?,
      job_card_notes = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(query, [job_card_no || '', job_card_date || '', job_card_notes || '', id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM accounts_work_confirmed WHERE id = ?', [id], (gErr, updatedWork) => {
      if (gErr) return res.status(500).json({ error: gErr.message });
      const io = req.app.get('io');
      if (io) io.emit('accounts_work_confirmed_updated', updatedWork);
      res.json({ message: 'Job Card updated successfully', work: updatedWork });
    });
  });
});

// GET download a file attachment with original filename header
router.get('/work-confirmed/files/:fileId/download', (req, res) => {
  const { fileId } = req.params;
  db.get('SELECT * FROM accounts_work_confirmed_files WHERE id = ?', [fileId], (err, file) => {
    if (err || !file) {
      return res.status(404).json({ error: 'File attachment not found' });
    }

    const filePath = path.join(workUploadsDir, file.stored_filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File missing from storage disk' });
    }

    res.download(filePath, file.original_name);
  });
});

// DELETE a file attachment from project folder
router.delete('/work-confirmed/:id/files/:fileId', (req, res) => {
  const { id, fileId } = req.params;
  db.get('SELECT * FROM accounts_work_confirmed_files WHERE id = ? AND work_id = ?', [fileId, id], (err, file) => {
    if (err || !file) {
      return res.status(404).json({ error: 'File attachment not found' });
    }

    const filePath = path.join(workUploadsDir, file.stored_filename);
    if (path.dirname(filePath) === workUploadsDir && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) { console.error('Error removing file:', e); }
    }

    db.run('DELETE FROM accounts_work_confirmed_files WHERE id = ?', [fileId], (dErr) => {
      if (dErr) return res.status(500).json({ error: dErr.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('accounts_work_file_deleted', { work_id: Number(id), file_id: Number(fileId) });
      }

      res.json({ success: true, message: 'File deleted successfully', fileId: Number(fileId) });
    });
  });
});

// PATCH rename a file in project folder
router.patch('/work-confirmed/:id/files/:fileId/rename', (req, res) => {
  const { id, fileId } = req.params;
  const { new_name } = req.body || {};

  if (!new_name || !new_name.trim()) {
    return res.status(400).json({ error: 'New file name cannot be empty' });
  }

  db.get('SELECT * FROM accounts_work_confirmed_files WHERE id = ? AND work_id = ?', [fileId, id], (err, file) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!file) return res.status(404).json({ error: 'File attachment not found' });

    let trimmed = new_name.trim();
    const oldExt = path.extname(file.original_name);
    // If user didn't specify extension or removed it, preserve existing extension
    if (oldExt && !path.extname(trimmed)) {
      trimmed = `${trimmed}${oldExt}`;
    }

    db.run(
      'UPDATE accounts_work_confirmed_files SET original_name = ? WHERE id = ?',
      [trimmed, fileId],
      function (uErr) {
        if (uErr) return res.status(500).json({ error: uErr.message });

        db.get('SELECT * FROM accounts_work_confirmed_files WHERE id = ?', [fileId], (fErr, updatedFile) => {
          if (fErr) return res.status(500).json({ error: fErr.message });

          const io = req.app.get('io');
          if (io) {
            io.emit('accounts_work_file_renamed', {
              work_id: Number(id),
              file_id: Number(fileId),
              file: updatedFile
            });
          }

          res.json({ success: true, file: updatedFile });
        });
      }
    );
  });
});


// =========================================================
// 3. INTERNAL & CROSS-DEPARTMENT COMMUNICATIONS ENDPOINTS
// =========================================================

// GET communication messages by channel or personal 1-on-1 direct chat
router.get('/communications', (req, res) => {
  const { channel, user_id, contact_id, recipient_id } = req.query;
  const targetContactId = contact_id || recipient_id;

  let query = `
    SELECT c.*,
      (SELECT COUNT(*) FROM accounts_message_reads r WHERE r.message_id = c.id) AS read_count,
      (SELECT viewed_at FROM accounts_message_reads r WHERE r.message_id = c.id AND r.user_id = c.recipient_id LIMIT 1) AS direct_read_at,
      ${user_id ? `(SELECT COUNT(*) FROM accounts_message_reads r WHERE r.message_id = c.id AND r.user_id = ${Number(user_id)})` : '0'} AS read_by_me
    FROM accounts_communications c
    WHERE 1=1
  `;
  const params = [];

  if (channel === 'direct') {
    query += ' AND c.channel = ?';
    params.push('direct');
    if (user_id && targetContactId) {
      query += ' AND ((c.sender_id = ? AND c.recipient_id = ?) OR (c.sender_id = ? AND c.recipient_id = ?))';
      params.push(user_id, targetContactId, targetContactId, user_id);
    } else if (user_id || targetContactId) {
      const singleId = user_id || targetContactId;
      query += ' AND (c.sender_id = ? OR c.recipient_id = ?)';
      params.push(singleId, singleId);
    }
  } else if (channel && channel !== 'all') {
    query += ' AND c.channel = ?';
    params.push(channel);
    // Strict isolation: non-members cannot read channel messages
    if (user_id) {
      query += ' AND EXISTS (SELECT 1 FROM accounts_channel_members m WHERE m.channel_key = c.channel AND m.user_id = ?)';
      params.push(user_id);
    }
  } else if (user_id) {
    // If fetching all messages, strictly include only direct chats involving user_id OR group channels where user_id is an active member
    query += ` AND (
      (c.channel = 'direct' AND (c.sender_id = ? OR c.recipient_id = ?))
      OR
      (c.channel != 'direct' AND c.channel IN (SELECT channel_key FROM accounts_channel_members WHERE user_id = ?))
    )`;
    params.push(user_id, user_id, user_id);
  }

  query += ' ORDER BY c.created_at ASC, c.id ASC LIMIT 500';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const formatted = (rows || []).map((r) => {
      try {
        r.payment_history = typeof r.payment_history === 'string' ? JSON.parse(r.payment_history || '[]') : (r.payment_history || []);
      } catch (e) {
        r.payment_history = [];
      }
      return r;
    });
    res.json(formatted);
  });
});

// GET personal chat contacts list with latest message summary
router.get('/communications/contacts', (req, res) => {
  const { user_id } = req.query;
  if (!user_id) return res.json([]);

  const sql = `
    SELECT c.*,
      CASE WHEN c.sender_id = ? THEN c.recipient_id ELSE c.sender_id END as contact_id,
      CASE WHEN c.sender_id = ? THEN c.recipient_name ELSE c.sender_name END as contact_name
    FROM accounts_communications c
    WHERE c.channel = 'direct' AND (c.sender_id = ? OR c.recipient_id = ?)
    ORDER BY c.created_at DESC, c.id DESC
  `;

  db.all(sql, [user_id, user_id, user_id, user_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const contactMap = {};
    (rows || []).forEach(r => {
      if (r.contact_id && !contactMap[r.contact_id]) {
        contactMap[r.contact_id] = {
          contact_id: Number(r.contact_id),
          contact_name: r.contact_name,
          last_message: r.message,
          last_message_time: r.created_at,
          priority: r.priority,
          last_sender_id: r.sender_id
        };
      }
    });

    res.json(Object.values(contactMap));
  });
});

// POST mark messages as read by a user (WhatsApp-style read receipts)
router.post('/communications/mark-read', (req, res) => {
  const { channel, user_id, user_name, user_role, user_specialization, message_ids, contact_id } = req.body;
  if (!user_id) return res.status(400).json({ error: 'user_id is required' });

  const saveReadsForMessages = (msgs) => {
    if (!msgs || msgs.length === 0) return res.json({ marked: 0, message_ids: [] });

    const insertSql = `
      INSERT OR IGNORE INTO accounts_message_reads
      (message_id, user_id, user_name, user_role, user_specialization, viewed_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `;

    const stmt = db.prepare(insertSql);
    msgs.forEach(m => {
      stmt.run(m.id, user_id, user_name || 'Staff', user_role || 'staff', user_specialization || user_role || 'Staff');
    });
    stmt.finalize((err) => {
      if (err) return res.status(500).json({ error: err.message });

      const readIds = msgs.map(m => m.id);
      const io = req.app.get('io');
      if (io) {
        io.emit('accounts_messages_read', {
          message_ids: readIds,
          user_id: Number(user_id),
          user_name: user_name || 'Staff',
          channel: channel || 'all',
          contact_id: contact_id ? Number(contact_id) : null,
          viewed_at: new Date().toISOString()
        });
      }

      res.json({ marked: readIds.length, message_ids: readIds });
    });
  };

  if (Array.isArray(message_ids) && message_ids.length > 0) {
    const placeholders = message_ids.map(() => '?').join(',');
    const selectSql = `SELECT id FROM accounts_communications WHERE id IN (${placeholders}) AND sender_id != ?`;
    db.all(selectSql, [...message_ids, user_id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      saveReadsForMessages(rows);
    });
  } else if (channel === 'direct' && contact_id) {
    const selectSql = `
      SELECT id FROM accounts_communications
      WHERE channel = 'direct' AND sender_id = ? AND recipient_id = ?
    `;
    db.all(selectSql, [contact_id, user_id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      saveReadsForMessages(rows);
    });
  } else if (channel && channel !== 'direct') {
    const selectSql = `
      SELECT id FROM accounts_communications
      WHERE channel = ? AND sender_id != ?
    `;
    db.all(selectSql, [channel, user_id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      saveReadsForMessages(rows);
    });
  } else {
    res.json({ marked: 0, message_ids: [] });
  }
});

// GET detailed WhatsApp-style Message Info (each and every person viewed time)
router.get('/communications/:id/info', (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM accounts_communications WHERE id = ?', [id], (err, msg) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    // Fetch all read receipts for this message with user details
    const readsSql = `
      SELECT r.user_id, r.user_name, r.user_role, r.user_specialization, r.viewed_at,
             u.specialization, u.role
      FROM accounts_message_reads r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.message_id = ?
      ORDER BY r.viewed_at ASC
    `;

    db.all(readsSql, [id], (errR, reads) => {
      if (errR) return res.status(500).json({ error: errR.message });

      const readList = reads || [];
      const readUserIds = new Set(readList.map(r => Number(r.user_id)));

      if (msg.channel === 'direct') {
        db.get('SELECT id, name, role, specialization FROM users WHERE id = ?', [msg.recipient_id], (errU, recipient) => {
          const isRead = readUserIds.has(Number(msg.recipient_id));
          const recipientReadRecord = readList.find(r => Number(r.user_id) === Number(msg.recipient_id));

          return res.json({
            message: msg,
            is_direct: true,
            read_by: recipientReadRecord ? [recipientReadRecord] : [],
            delivered_to: (!isRead && recipient) ? [{
              user_id: recipient.id,
              user_name: recipient.name,
              user_role: recipient.role,
              user_specialization: recipient.specialization || recipient.role,
              delivered_at: msg.created_at
            }] : [],
            total_target_count: 1,
            total_read_count: isRead ? 1 : 0
          });
        });
        return;
      }

      // Group channel message: fetch channel members or all active users
      db.all('SELECT user_id, user_name, user_role, user_specialization, is_admin FROM accounts_channel_members WHERE channel_key = ?', [msg.channel], (errM, channelMembers) => {
        if (!errM && channelMembers && channelMembers.length > 0) {
          const deliveredList = [];
          channelMembers.forEach(cm => {
            if (Number(cm.user_id) !== Number(msg.sender_id) && !readUserIds.has(Number(cm.user_id))) {
              deliveredList.push({
                user_id: cm.user_id,
                user_name: cm.user_name,
                user_role: cm.user_role,
                user_specialization: cm.user_specialization,
                delivered_at: msg.created_at
              });
            }
          });

          return res.json({
            message: msg,
            is_direct: false,
            read_by: readList,
            delivered_to: deliveredList,
            total_target_count: channelMembers.filter(cm => Number(cm.user_id) !== Number(msg.sender_id)).length,
            total_read_count: readList.length
          });
        } else {
          // Default channel
          db.all('SELECT id, name, role, specialization FROM users WHERE id != ?', [msg.sender_id], (errUsers, allUsers) => {
            const deliveredList = [];
            (allUsers || []).forEach(u => {
              if (!readUserIds.has(Number(u.id))) {
                deliveredList.push({
                  user_id: u.id,
                  user_name: u.name,
                  user_role: u.role,
                  user_specialization: u.specialization || u.role,
                  delivered_at: msg.created_at
                });
              }
            });

            return res.json({
              message: msg,
              is_direct: false,
              read_by: readList,
              delivered_to: deliveredList,
              total_target_count: (allUsers || []).length,
              total_read_count: readList.length
            });
          });
        }
      });
    });
  });
});

// POST send new communication message
router.post('/communications', (req, res) => {
  const {
    sender_id,
    sender_name,
    sender_role = 'accounts',
    channel = 'accounts_team',
    recipient_id = null,
    recipient_name = null,
    message,
    priority = 'normal',
    attachment_info = ''
  } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }

  const proceedInsert = () => {
    const sql = `
      INSERT INTO accounts_communications (
        sender_id, sender_name, sender_role, channel,
        recipient_id, recipient_name, message, priority, attachment_info
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      sender_id, sender_name || 'Staff', sender_role, channel,
      recipient_id, recipient_name, message.trim(), priority, attachment_info
    ];

    db.run(sql, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get('SELECT * FROM accounts_communications WHERE id = ?', [this.lastID], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        if (channel !== 'direct') {
          db.all('SELECT user_id FROM accounts_channel_members WHERE channel_key = ?', [channel], (mErr, members) => {
            const memberIds = (members || []).map(m => Number(m.user_id));
            const socketPayload = { ...row, member_user_ids: memberIds };
            const io = req.app.get('io');
            if (io) io.emit('accounts_communication_message', socketPayload);
            res.status(201).json(socketPayload);
          });
        } else {
          const io = req.app.get('io');
          if (io) io.emit('accounts_communication_message', row);
          res.status(201).json(row);
        }
      });
    });
  };

  // WhatsApp Group Membership Isolation:
  // If sending to a group channel, user must be a member of that channel
  if (channel !== 'direct') {
    db.get('SELECT 1 FROM accounts_channel_members WHERE channel_key = ? AND user_id = ?', [channel, sender_id], (errM, member) => {
      if (errM) return res.status(500).json({ error: errM.message });
      if (!member) {
        return res.status(403).json({ error: 'You cannot send messages to this group because you are not a participant.' });
      }
      proceedInsert();
    });
  } else {
    proceedInsert();
  }
});

// PUT edit a communication message
router.put('/communications/:id', (req, res) => {
  const { id } = req.params;
  const { message, user_id, user_name } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Edited message cannot be empty' });
  }

  db.get('SELECT * FROM accounts_communications WHERE id = ?', [id], (err, msg) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    if (msg.is_deleted === 1) {
      return res.status(400).json({ error: 'Cannot edit a deleted message' });
    }

    // Permission check: Sender or system admin/developer/director
    const isSender = Number(msg.sender_id) === Number(user_id);
    if (!isSender && !['developer', 'director'].includes(req.body.user_role)) {
      return res.status(403).json({ error: 'Only the author can edit this message' });
    }

    const editedAt = new Date().toISOString();
    const updateSql = `
      UPDATE accounts_communications
      SET message = ?, is_edited = 1, edited_at = ?
      WHERE id = ?
    `;

    db.run(updateSql, [message.trim(), editedAt, id], function (err2) {
      if (err2) return res.status(500).json({ error: err2.message });

      db.get('SELECT * FROM accounts_communications WHERE id = ?', [id], (err3, updatedMsg) => {
        if (err3) return res.status(500).json({ error: err3.message });

        const io = req.app.get('io');
        if (io) io.emit('accounts_communication_updated', updatedMsg);

        res.json(updatedMsg);
      });
    });
  });
});

// DELETE delete communication message (WhatsApp-style delete for everyone or soft-delete)
router.delete('/communications/:id', (req, res) => {
  const { id } = req.params;
  const { user_id, user_name, user_role, hard_delete } = req.body || {};

  db.get('SELECT * FROM accounts_communications WHERE id = ?', [id], (err, msg) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!msg) return res.status(404).json({ error: 'Message not found' });

    const isSender = Number(msg.sender_id) === Number(user_id);
    const isSuperAdmin = ['developer', 'director'].includes(user_role);

    // If in group channel, check if user is group admin
    let isChannelAdmin = false;
    const proceedWithDeletion = () => {
      const hasPermission = isSender || isSuperAdmin || isChannelAdmin;
      if (!hasPermission) {
        return res.status(403).json({ error: 'You do not have permission to delete this message' });
      }

      if (hard_delete === true && (isSuperAdmin || isSender)) {
        // Hard delete permanently removes record
        db.run('DELETE FROM accounts_communications WHERE id = ?', [id], function (err2) {
          if (err2) return res.status(500).json({ error: err2.message });
          const io = req.app.get('io');
          if (io) io.emit('accounts_communication_deleted', { id: Number(id), hard: true, channel: msg.channel });
          res.json({ message: 'Message permanently deleted', id: Number(id) });
        });
      } else {
        // WhatsApp-style soft delete "This message was deleted"
        const deletedAt = new Date().toISOString();
        const deleterName = user_name || 'User';
        const updateSql = `
          UPDATE accounts_communications
          SET is_deleted = 1, deleted_by_name = ?, deleted_at = ?
          WHERE id = ?
        `;
        db.run(updateSql, [deleterName, deletedAt, id], function (err2) {
          if (err2) return res.status(500).json({ error: err2.message });
          db.get('SELECT * FROM accounts_communications WHERE id = ?', [id], (err3, updatedMsg) => {
            const io = req.app.get('io');
            if (io && updatedMsg) io.emit('accounts_communication_updated', updatedMsg);
            res.json(updatedMsg || { id: Number(id), is_deleted: 1 });
          });
        });
      }
    };

    if (msg.channel && msg.channel !== 'direct') {
      db.get('SELECT is_admin FROM accounts_channel_members WHERE channel_key = ? AND user_id = ?', [msg.channel, user_id], (errM, member) => {
        if (!errM && member && member.is_admin === 1) {
          isChannelAdmin = true;
        }
        proceedWithDeletion();
      });
    } else {
      proceedWithDeletion();
    }
  });
});

// =========================================================
// 3b. WHATSAPP-STYLE GROUP / CHANNEL MEMBERS ENDPOINTS
// =========================================================

const DEFAULT_CHANNELS = [
  {
    key: 'accounts_team',
    name: 'Accounts Department Channel',
    shortName: 'Accounts Team',
    description: 'Internal team dispatch, daily accounting logs, cashbook reconciliation, and purchase reviews.',
    scope: 'Accounts & Finance Internal'
  },
  {
    key: 'management',
    name: 'Management & Accounts Channel',
    shortName: 'Management & Director',
    description: 'Executive channel with Managing Director and Operations Management for major budget and payment authorizations.',
    scope: 'Executive & Strategic Oversight'
  },
  {
    key: 'front_office',
    name: 'Front Office & Billing Coordination',
    shortName: 'Front Office & Staff',
    description: 'Coordination channel with front office desk for token receipts, confirmed work advance collection, and dispatch clearance.',
    scope: 'Front Office Operations'
  }
];

// GET all channels with member list and member count
router.get('/channels', (req, res) => {
  const { user_id, all } = req.query;

  db.all('SELECT * FROM accounts_channels ORDER BY id ASC', [], (err, dbChannels) => {
    if (err) return res.status(500).json({ error: err.message });

    const channelList = (dbChannels && dbChannels.length > 0) ? dbChannels : DEFAULT_CHANNELS;

    db.all('SELECT * FROM accounts_channel_members ORDER BY is_admin DESC, user_name ASC', [], (err2, members) => {
      if (err2) return res.status(500).json({ error: err2.message });

      // Check user role if user_id is provided
      db.get('SELECT role FROM users WHERE id = ?', [user_id], (errU, requestingUser) => {
        const isSuperAdmin = requestingUser && (requestingUser.role === 'director' || requestingUser.role === 'developer');

        const membersByChannel = {};
        (members || []).forEach(m => {
          if (!membersByChannel[m.channel_key]) membersByChannel[m.channel_key] = [];
          membersByChannel[m.channel_key].push(m);
        });

        let result = channelList.map(ch => {
          const chMembers = membersByChannel[ch.key] || [];
          const isMember = isSuperAdmin ? true : (user_id ? chMembers.some(m => Number(m.user_id) === Number(user_id)) : true);
          return {
            id: ch.id,
            key: ch.key,
            name: ch.name,
            shortName: ch.short_name || ch.shortName || ch.name,
            description: ch.description || '',
            scope: ch.scope || 'Company Channel',
            icon: ch.icon || 'Users',
            created_by_id: ch.created_by_id,
            created_by_name: ch.created_by_name,
            members: chMembers,
            memberCount: chMembers.length,
            is_member: isMember
          };
        });

        // Strict WhatsApp isolation: If user_id is provided, only return channels the user belongs to unless all=true (super admins always see all channels)
        if (user_id && all !== 'true' && !isSuperAdmin) {
          result = result.filter(ch => ch.is_member);
        }

        res.json(result);
      });
    });
  });
});

// POST create a new custom group channel
router.post('/channels', (req, res) => {
  const {
    name,
    short_name,
    description = '',
    scope = 'General Team Coordination',
    icon = 'Users',
    initial_member_ids = [],
    created_by_id,
    created_by_name = 'Staff'
  } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Group name is required' });
  }

  const cleanName = name.trim();
  const shortName = (short_name && short_name.trim()) ? short_name.trim() : cleanName.slice(0, 20);
  // Generate unique slug key
  const baseKey = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'group';
  const uniqueKey = `${baseKey}_${Date.now().toString().slice(-4)}`;

  const sql = `
    INSERT INTO accounts_channels (
      key, name, short_name, description, scope, icon, created_by_id, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(sql, [uniqueKey, cleanName, shortName, description.trim(), scope.trim(), icon, created_by_id, created_by_name], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    const newChannelId = this.lastID;

    // Add creator as initial admin member
    const memberInserts = [];
    if (created_by_id) {
      memberInserts.push({ id: created_by_id, name: created_by_name, is_admin: 1 });
    }

    // Add other initial selected members
    if (Array.isArray(initial_member_ids)) {
      initial_member_ids.forEach(uid => {
        if (Number(uid) !== Number(created_by_id)) {
          memberInserts.push({ id: uid, is_admin: 0 });
        }
      });
    }

    // If Director or Developer was selected by the creator, ensure they have admin privileges
    db.all("SELECT id FROM users WHERE role IN ('director', 'developer')", [], (errExec, execUsers) => {
      const execIds = new Set((execUsers || []).map(u => Number(u.id)));
      memberInserts.forEach(m => {
        if (execIds.has(Number(m.id))) {
          m.is_admin = 1;
        }
      });

      const insertNextMember = (idx) => {
        if (idx >= memberInserts.length) {
          // Send initial WhatsApp-style welcome notice
          const welcomeMsg = `Group "${cleanName}" created by ${created_by_name}.`;
          const sysMsgSql = `
            INSERT INTO accounts_communications (sender_id, sender_name, sender_role, channel, message, priority)
            VALUES (0, 'System', 'system', ?, ?, 'normal')
          `;
          db.run(sysMsgSql, [uniqueKey, welcomeMsg], function () {
            // Fetch full channel object and broadcast
            db.get('SELECT * FROM accounts_channels WHERE id = ?', [newChannelId], (err3, chRow) => {
              db.all('SELECT * FROM accounts_channel_members WHERE channel_key = ? ORDER BY is_admin DESC, user_name ASC', [uniqueKey], (err4, memRows) => {
                const fullChannel = {
                  id: chRow.id,
                  key: chRow.key,
                  name: chRow.name,
                  shortName: chRow.short_name,
                  description: chRow.description,
                  scope: chRow.scope,
                  icon: chRow.icon,
                  created_by_id: chRow.created_by_id,
                  created_by_name: chRow.created_by_name,
                  members: memRows || [],
                  memberCount: (memRows || []).length
                };

                const io = req.app.get('io');
                if (io) {
                  io.emit('accounts_channel_created', fullChannel);
                }

                res.status(201).json(fullChannel);
              });
            });
          });
          return;
        }

        const m = memberInserts[idx];
        db.get('SELECT id, name, role, specialization FROM users WHERE id = ?', [m.id], (errU, u) => {
          if (!errU && u) {
            db.run(
              `INSERT OR REPLACE INTO accounts_channel_members (channel_key, user_id, user_name, user_role, user_specialization, is_admin, added_by_name)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [uniqueKey, u.id, u.name, u.role, u.specialization || u.role, m.is_admin ? 1 : 0, created_by_name],
              () => insertNextMember(idx + 1)
            );
          } else {
            insertNextMember(idx + 1);
          }
        });
      };

      insertNextMember(0);
    });
  });
});

// DELETE a custom channel (cannot delete system default channels)
router.delete('/channels/:channelKey', (req, res) => {
  const { channelKey } = req.params;
  const isProtected = ['accounts_team', 'management', 'front_office'].includes(channelKey);
  if (isProtected) {
    return res.status(400).json({ error: 'System default channels cannot be deleted.' });
  }

  db.run('DELETE FROM accounts_channels WHERE key = ?', [channelKey], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.run('DELETE FROM accounts_channel_members WHERE channel_key = ?', [channelKey], () => {});
    db.run('DELETE FROM accounts_communications WHERE channel = ?', [channelKey], () => {});

    const io = req.app.get('io');
    if (io) {
      io.emit('accounts_channel_deleted', { channelKey });
    }

    res.json({ message: 'Group deleted successfully', channelKey });
  });
});

// GET members of a specific channel
router.get('/channels/:channelKey/members', (req, res) => {
  const { channelKey } = req.params;
  db.all(
    'SELECT * FROM accounts_channel_members WHERE channel_key = ? ORDER BY is_admin DESC, user_name ASC',
    [channelKey],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows || []);
    }
  );
});

// POST add one or multiple members to a channel
router.post('/channels/:channelKey/members', (req, res) => {
  const { channelKey } = req.params;
  const { user_id, user_ids, added_by_name = 'Staff', is_admin = 0 } = req.body;

  let idsToAdd = [];
  if (Array.isArray(user_ids) && user_ids.length > 0) {
    idsToAdd = [...new Set(user_ids.map(Number).filter(id => !isNaN(id) && id > 0))];
  } else if (user_id) {
    const singleId = Number(user_id);
    if (!isNaN(singleId) && singleId > 0) idsToAdd = [singleId];
  }

  if (idsToAdd.length === 0) {
    return res.status(400).json({ error: 'User ID or user_ids array is required' });
  }

  // Lookup user details from users table
  const placeholders = idsToAdd.map(() => '?').join(',');
  db.all(
    `SELECT id, name, role, specialization, email, phone FROM users WHERE id IN (${placeholders})`,
    idsToAdd,
    (err, users) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!users || users.length === 0) return res.status(404).json({ error: 'No matching users found' });

      const sql = `
        INSERT OR REPLACE INTO accounts_channel_members (
          channel_key, user_id, user_name, user_role, user_specialization, is_admin, added_by_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      let completed = 0;
      let hasError = false;

      users.forEach((user) => {
        db.run(
          sql,
          [channelKey, user.id, user.name, user.role, user.specialization || user.role, is_admin ? 1 : 0, added_by_name],
          function (runErr) {
            if (hasError) return;
            if (runErr) {
              hasError = true;
              return res.status(500).json({ error: runErr.message });
            }
            completed++;
            if (completed === users.length) {
              // Automatically post WhatsApp-style consolidated system event message
              const userNames = users.map(u => u.name).filter(Boolean);
              let namesListText = '';
              if (userNames.length === 1) {
                namesListText = userNames[0];
              } else if (userNames.length === 2) {
                namesListText = `${userNames[0]} and ${userNames[1]}`;
              } else if (userNames.length <= 4) {
                namesListText = `${userNames.slice(0, -1).join(', ')} and ${userNames[userNames.length - 1]}`;
              } else {
                namesListText = `${userNames.slice(0, 3).join(', ')} and ${userNames.length - 3} others`;
              }
              const sysMsgText = `${added_by_name} added ${namesListText} to the group`;

              const sysMsgSql = `
                INSERT INTO accounts_communications (
                  sender_id, sender_name, sender_role, channel, message, priority
                ) VALUES (0, 'System', 'system', ?, ?, 'normal')
              `;

              db.run(sysMsgSql, [channelKey, sysMsgText], function (err2) {
                const io = req.app.get('io');
                if (io && !err2) {
                  db.get('SELECT * FROM accounts_communications WHERE id = ?', [this.lastID], (e, newMsg) => {
                    if (newMsg) {
                      db.all('SELECT user_id FROM accounts_channel_members WHERE channel_key = ?', [channelKey], (mErr, members) => {
                        const memberIds = (members || []).map(m => Number(m.user_id));
                        io.emit('accounts_communication_message', { ...newMsg, member_user_ids: memberIds });
                      });
                    }
                  });
                }
              });

              db.all(
                `SELECT * FROM accounts_channel_members WHERE channel_key = ? AND user_id IN (${placeholders})`,
                [channelKey, ...idsToAdd],
                (fetchErr, rows) => {
                  // Fetch all members of this channel to broadcast full updated members list
                  db.all('SELECT * FROM accounts_channel_members WHERE channel_key = ? ORDER BY is_admin DESC, user_name ASC', [channelKey], (allErr, allMembers) => {
                    const io = req.app.get('io');
                    if (io) {
                      io.emit('accounts_channel_members_updated', {
                        channel_key: channelKey,
                        action: 'added',
                        members: allMembers || rows || [],
                        new_members: rows || []
                      });
                    }

                    if (users.length === 1 && !Array.isArray(user_ids)) {
                      const singleRow = rows && rows[0] ? rows[0] : {
                        channel_key: channelKey,
                        user_id: users[0].id,
                        user_name: users[0].name,
                        user_role: users[0].role,
                        user_specialization: users[0].specialization || users[0].role,
                        is_admin: is_admin ? 1 : 0,
                        added_by_name
                      };
                      res.status(201).json(singleRow);
                    } else {
                      res.status(201).json({
                        success: true,
                        count: rows ? rows.length : users.length,
                        members: rows || []
                      });
                    }
                  });
                }
              );
            }
          }
        );
      });
    }
  );
});

// DELETE remove a member from a channel
router.delete('/channels/:channelKey/members/:userId', (req, res) => {
  const { channelKey, userId } = req.params;
  const { removed_by_name = 'Staff' } = req.query;

  db.get('SELECT * FROM accounts_channel_members WHERE channel_key = ? AND user_id = ?', [channelKey, userId], (err, member) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!member) return res.status(404).json({ error: 'Member not in this channel' });

    // Managing Director and Developer cannot be removed from any group
    if (member.user_role === 'director' || member.user_role === 'developer') {
      return res.status(403).json({ error: 'Managing Director and Developer cannot be removed from groups.' });
    }

    db.run('DELETE FROM accounts_channel_members WHERE channel_key = ? AND user_id = ?', [channelKey, userId], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      // Automatically post WhatsApp-style system event message
      const sysMsgSql = `
        INSERT INTO accounts_communications (
          sender_id, sender_name, sender_role, channel, message, priority
        ) VALUES (0, 'System', 'system', ?, ?, 'normal')
      `;
      const sysMsgText = `${removed_by_name} removed ${member.user_name} from the group`;

      db.run(sysMsgSql, [channelKey, sysMsgText], function (err2) {
        const io = req.app.get('io');
        if (io && !err2) {
          db.get('SELECT * FROM accounts_communications WHERE id = ?', [this.lastID], (e, newMsg) => {
            if (newMsg) {
              db.all('SELECT user_id FROM accounts_channel_members WHERE channel_key = ?', [channelKey], (mErr, members) => {
                const memberIds = (members || []).map(m => Number(m.user_id));
                if (!memberIds.includes(Number(userId))) memberIds.push(Number(userId));
                io.emit('accounts_communication_message', { ...newMsg, member_user_ids: memberIds });
              });
            }
          });
        }
      });

      db.all('SELECT * FROM accounts_channel_members WHERE channel_key = ? ORDER BY is_admin DESC, user_name ASC', [channelKey], (allErr, remainingMembers) => {
        const io = req.app.get('io');
        if (io) {
          io.emit('accounts_channel_members_updated', {
            channel_key: channelKey,
            action: 'removed',
            user_id: Number(userId),
            user_name: member.user_name,
            members: remainingMembers || []
          });
        }

        res.json({ message: 'Member removed from channel', user_id: Number(userId), channel_key: channelKey });
      });
    });
  });
});

// PATCH toggle or set group admin status for a member
router.patch('/channels/:channelKey/members/:userId/admin', (req, res) => {
  const { channelKey, userId } = req.params;
  const { is_admin, updated_by_name = 'Staff', updated_by_role } = req.body;

  db.get('SELECT * FROM accounts_channel_members WHERE channel_key = ? AND user_id = ?', [channelKey, userId], (err, member) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!member) return res.status(404).json({ error: 'Member not found in channel' });

    // Managing Director and Developer cannot be demoted from Group Admin
    if ((member.user_role === 'director' || member.user_role === 'developer') && is_admin === 0) {
      return res.status(403).json({ error: 'Managing Director and Developer must remain Group Admins.' });
    }

    const newAdminStatus = is_admin !== undefined ? (is_admin ? 1 : 0) : (member.is_admin === 1 ? 0 : 1);

    db.run(
      'UPDATE accounts_channel_members SET is_admin = ? WHERE channel_key = ? AND user_id = ?',
      [newAdminStatus, channelKey, userId],
      function (err2) {
        if (err2) return res.status(500).json({ error: err2.message });

        // System event message
        const actionLabel = newAdminStatus === 1 ? 'made group admin' : 'dismissed as group admin';
        const sysMsgText = `${updated_by_name} ${actionLabel === 'made group admin' ? 'promoted' : 'removed'} ${member.user_name} ${actionLabel === 'made group admin' ? 'to Group Admin' : 'from Group Admin'}`;
        const sysMsgSql = `
          INSERT INTO accounts_communications (
            sender_id, sender_name, sender_role, channel, message, priority
          ) VALUES (0, 'System', 'system', ?, ?, 'normal')
        `;

        db.run(sysMsgSql, [channelKey, sysMsgText], function (err3) {
          const io = req.app.get('io');
          if (io && !err3) {
            db.get('SELECT * FROM accounts_communications WHERE id = ?', [this.lastID], (e, newMsg) => {
              if (newMsg) io.emit('accounts_communication_message', newMsg);
            });
          }
        });

        const io = req.app.get('io');
        const updatedMember = { ...member, is_admin: newAdminStatus };
        if (io) {
          io.emit('accounts_channel_members_updated', {
            channel_key: channelKey,
            action: 'admin_toggled',
            member: updatedMember
          });
        }

        res.json({ success: true, member: updatedMember });
      }
    );
  });
});



// =========================================================
// 4. DAILY TASK DETAILS UPDATING ENDPOINTS
// =========================================================

// GET daily tasks (filter by user_id, date, status)
router.get('/daily-tasks', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  const { user_id, date, status } = req.query;
  let query = 'SELECT * FROM accounts_daily_tasks WHERE 1=1';
  const params = [];

  if (user_id && user_id !== 'all') {
    query += ' AND user_id = ?';
    params.push(user_id);
  }
  if (date) {
    query += ' AND task_date = ?';
    params.push(date);
  }
  if (status && status !== 'all') {
    query += ' AND status = ?';
    params.push(status);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const formatted = (rows || []).map(r => {
      try { r.logs = JSON.parse(r.time_logs || '[]'); } catch (e) { r.logs = []; }
      return r;
    });
    res.json(formatted);
  });
});

// POST create accounts daily task
router.post('/daily-tasks', (req, res) => {
  const {
    user_id,
    assigned_to_name = '',
    assigned_by_id = null,
    assigned_by_name = '',
    is_self_task = 0,
    title,
    description = '',
    category = 'General Accounts',
    task_date,
    priority = 'medium',
    status = 'pending',
    deadline_at = null,
    is_midday = 0,
    notes = ''
  } = req.body;

  if (!user_id || !title || !title.trim()) {
    return res.status(400).json({ error: 'User ID and Task title are required' });
  }

  const currentDate = task_date || new Date().toISOString().split('T')[0];

  // Strict rule: Sreeja (id: 88) and Sino V K (id: 29) can only add tasks for themselves
  let effectiveUserId = user_id;
  let effectiveIsSelfTask = is_self_task ? 1 : 0;
  if (Number(assigned_by_id) === 88 || (assigned_by_name && String(assigned_by_name).trim().toLowerCase() === 'sreeja')) {
    effectiveUserId = 88;
    effectiveIsSelfTask = 1;
  } else if (Number(assigned_by_id) === 29 || (assigned_by_name && String(assigned_by_name).trim().toLowerCase().includes('sino'))) {
    effectiveUserId = 29;
    effectiveIsSelfTask = 1;
  }

  db.get('SELECT name FROM users WHERE id = ?', [effectiveUserId], (uErr, uRow) => {
    const finalAssignedName = ([88, 29].includes(Number(effectiveUserId)) && uRow) ? uRow.name : (assigned_to_name || (uRow ? uRow.name : 'Accounts Staff'));

    const sql = `
      INSERT INTO accounts_daily_tasks (
        user_id, assigned_to_name, assigned_by_id, assigned_by_name, is_self_task,
        title, description, category,
        task_date, priority, status, deadline_at, is_midday, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      effectiveUserId, finalAssignedName, assigned_by_id || null, assigned_by_name || '', effectiveIsSelfTask,
      title.trim(), description, category,
      currentDate, priority, status, deadline_at || null, is_midday ? 1 : 0, notes
    ];

    db.run(sql, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get('SELECT * FROM accounts_daily_tasks WHERE id = ?', [this.lastID], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('accounts_task_created', row);
          io.emit('accounts_erp_refresh', { type: 'task_created', task: row });
        }

        // Cross-system sync: If assigned to manager, management, employee, or by Sajitha Manoj,
        // sync to tasks table so it appears in assignee's workstation, manager dashboard, and company schedule
        db.get('SELECT * FROM users WHERE id = ?', [effectiveUserId], (uErr2, targetUser) => {
          if (targetUser && (targetUser.role !== 'accounts' || Number(assigned_by_id) === 32 || String(assigned_by_name).toLowerCase().includes('sajitha'))) {
            db.run(
              `INSERT INTO tasks (user_id, assigned_by_id, title, description, priority, task_date, deadline_at, is_midday, status, timer_status, total_active_seconds)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [effectiveUserId, assigned_by_id || null, title.trim(), description || '', priority, currentDate, deadline_at || null, is_midday ? 1 : 0, status || 'pending', 'idle', 0],
              function (syncErr) {
                if (!syncErr && this.lastID && io) {
                  db.get('SELECT t.*, u.name as user_name FROM tasks t JOIN users u ON t.user_id = u.id WHERE t.id = ?', [this.lastID], (ftErr, ftRow) => {
                    if (!ftErr && ftRow) {
                      io.emit('task_created', ftRow);
                    }
                  });
                }
              }
            );
          }
        });

        res.status(201).json(row);
      });
    });
  });
});

// PUT update daily task (status, stopwatch timer, notes)
router.put('/daily-tasks/:id', (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    category,
    priority,
    status,
    deadline_at,
    is_midday,
    timer_status,
    total_active_seconds,
    notes,
    completed_at
  } = req.body;

  let finalCompletedAt = completed_at;
  if (status === 'completed' && !completed_at) {
    finalCompletedAt = new Date().toISOString();
  }

  const sql = `
    UPDATE accounts_daily_tasks SET
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      category = COALESCE(?, category),
      priority = COALESCE(?, priority),
      status = COALESCE(?, status),
      deadline_at = COALESCE(?, deadline_at),
      is_midday = COALESCE(?, is_midday),
      timer_status = COALESCE(?, timer_status),
      total_active_seconds = COALESCE(?, total_active_seconds),
      notes = COALESCE(?, notes),
      completed_at = COALESCE(?, completed_at),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    title, description, category, priority, status,
    deadline_at !== undefined ? deadline_at : null,
    is_midday !== undefined ? (is_midday ? 1 : 0) : null,
    timer_status, total_active_seconds, notes, finalCompletedAt, id
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_daily_tasks WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('accounts_task_updated', row);
        io.emit('accounts_erp_refresh', { type: 'task_updated', task: row });
      }

      // Sync status / details to tasks table if present
      if (row) {
        db.run(
          `UPDATE tasks SET 
             status = COALESCE(?, status),
             completed_at = COALESCE(?, completed_at),
             timer_status = COALESCE(?, timer_status),
             total_active_seconds = COALESCE(?, total_active_seconds),
             updated_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND task_date = ? AND LOWER(TRIM(title)) = LOWER(TRIM(?))`,
          [row.status, row.completed_at, row.timer_status, row.total_active_seconds, row.user_id, row.task_date, row.title],
          () => {
            if (io) {
              db.get('SELECT * FROM tasks WHERE user_id = ? AND task_date = ? AND LOWER(TRIM(title)) = LOWER(TRIM(?))', [row.user_id, row.task_date, row.title], (gtErr, gtRow) => {
                if (!gtErr && gtRow) {
                  io.emit('task_updated', gtRow);
                }
              });
            }
          }
        );
      }

      res.json(row);
    });
  });
});

// DELETE daily task
router.delete('/daily-tasks/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_daily_tasks WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) {
      io.emit('accounts_task_deleted', { id: Number(id) });
      io.emit('accounts_erp_refresh', { type: 'task_deleted', taskId: Number(id) });
    }

    res.json({ message: 'Task deleted successfully', id: Number(id) });
  });
});


// =========================================================
// 5. QUOTATION DETAILS ENDPOINTS
// =========================================================

// GET all quotations
router.get('/quotations', (req, res) => {
  const { status, department, search } = req.query;
  let query = 'SELECT * FROM accounts_quotations WHERE 1=1';
  const params = [];

  if (status && status !== 'all') {
    query += ' AND status = ?';
    params.push(status);
  }
  if (department && department !== 'all') {
    query += ' AND department = ?';
    params.push(department);
  }
  if (search && search.trim()) {
    query += ' AND (quotation_no LIKE ? OR client_name LIKE ? OR project_title LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term);
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const formatted = (rows || []).map((r) => {
      try {
        r.payment_history = typeof r.payment_history === 'string' ? JSON.parse(r.payment_history || '[]') : (r.payment_history || []);
      } catch (e) {
        r.payment_history = [];
      }
      return r;
    });
    res.json(formatted);
  });
});

// POST create quotation
router.post('/quotations', (req, res) => {
  const {
    quotation_no,
    client_name,
    client_phone = '',
    project_title,
    department = 'Signage',
    estimated_amount = 0,
    status = 'draft',
    quotation_date,
    valid_until = '',
    prepared_by = 'Estimation Team',
    scope_of_work = '',
    file_url = '',
    notes = ''
  } = req.body;

  if (!client_name || !project_title) {
    return res.status(400).json({ error: 'Client name and Project title are required' });
  }

  const generatedNo = quotation_no || `QT-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const qDate = quotation_date || new Date().toISOString().split('T')[0];

  const sql = `
    INSERT INTO accounts_quotations (
      quotation_no, client_name, client_phone, project_title, department,
      estimated_amount, status, quotation_date, valid_until, prepared_by,
      scope_of_work, file_url, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    generatedNo, client_name.trim(), client_phone, project_title.trim(), department,
    Number(estimated_amount) || 0, status, qDate, valid_until, prepared_by,
    scope_of_work, file_url, notes
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_quotations WHERE id = ?', [this.lastID], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) io.emit('accounts_quotation_created', row);

      res.status(201).json(row);
    });
  });
});

// PUT update quotation
router.put('/quotations/:id', (req, res) => {
  const { id } = req.params;
  const {
    quotation_no,
    client_name,
    client_phone,
    project_title,
    department,
    estimated_amount,
    status,
    quotation_date,
    valid_until,
    prepared_by,
    scope_of_work,
    file_url,
    notes
  } = req.body;

  const sql = `
    UPDATE accounts_quotations SET
      quotation_no = COALESCE(?, quotation_no),
      client_name = COALESCE(?, client_name),
      client_phone = COALESCE(?, client_phone),
      project_title = COALESCE(?, project_title),
      department = COALESCE(?, department),
      estimated_amount = COALESCE(?, estimated_amount),
      status = COALESCE(?, status),
      quotation_date = COALESCE(?, quotation_date),
      valid_until = COALESCE(?, valid_until),
      prepared_by = COALESCE(?, prepared_by),
      scope_of_work = COALESCE(?, scope_of_work),
      file_url = COALESCE(?, file_url),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    quotation_no, client_name, client_phone, project_title, department,
    estimated_amount !== undefined ? Number(estimated_amount) : null,
    status, quotation_date, valid_until, prepared_by, scope_of_work, file_url, notes, id
  ];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_quotations WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) io.emit('accounts_quotation_updated', row);

      res.json(row);
    });
  });
});

// DELETE quotation
router.delete('/quotations/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_quotations WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) io.emit('accounts_quotation_deleted', { id: Number(id) });

    res.json({ message: 'Quotation deleted successfully', id: Number(id) });
  });
});

// POST 1-click Convert Approved Quotation to Work Confirmed Project
router.post('/quotations/:id/convert-to-work-confirmed', (req, res) => {
  const { id } = req.params;
  const { advance_received = 0, designer_assigned = '', notes = '', created_by_name = '' } = req.body;

  db.get('SELECT * FROM accounts_quotations WHERE id = ?', [id], (err, quote) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!quote) return res.status(404).json({ error: 'Quotation not found' });

    const qAmt = Number(quote.estimated_amount) || 0;
    const adv = Number(advance_received) || 0;
    const bal = Math.max(0, qAmt - adv);
    const billingStatus = adv >= qAmt && qAmt > 0 ? 'fully_paid' : (adv > 0 ? 'advance_paid' : 'advance_pending');

    const insertSql = `
      INSERT INTO accounts_work_confirmed (
        project_name, client_name, client_phone, project_category,
        confirmed_design_info, confirmed_quotation_no, quotation_amount, advance_received,
        balance_amount, billing_status, bills_info, designer_assigned, production_status,
        notes, created_by_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const bills = adv > 0 ? [{
      invoice_no: `ADV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      date: new Date().toISOString().split('T')[0],
      type: 'Advance Bill',
      amount: adv,
      status: 'Paid'
    }] : [];

    const insertParams = [
      quote.project_title, quote.client_name, quote.client_phone || '', quote.department || 'Signage',
      quote.scope_of_work || 'As per approved quotation', quote.quotation_no, qAmt, adv, bal,
      billingStatus, JSON.stringify(bills), designer_assigned, 'Confirmed / In Progress',
      notes || `Converted from quotation ${quote.quotation_no}`, created_by_name || 'Accounts Staff'
    ];

    db.run(insertSql, insertParams, function (err) {
      if (err) return res.status(500).json({ error: err.message });
      const newWorkId = this.lastID;

      // Update quotation status to approved
      db.run("UPDATE accounts_quotations SET status = 'approved', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);

      db.get('SELECT * FROM accounts_work_confirmed WHERE id = ?', [newWorkId], (err, newWork) => {
        if (err) return res.status(500).json({ error: err.message });
        try { newWork.bills = JSON.parse(newWork.bills_info || '[]'); } catch (e) { newWork.bills = []; }

        const io = req.app.get('io');
        if (io) {
          io.emit('accounts_work_confirmed_created', newWork);
          io.emit('accounts_quotation_updated', { ...quote, status: 'approved' });
        }

        res.status(201).json({
          message: 'Quotation successfully converted to Work Confirmed',
          workConfirmed: newWork
        });
      });
    });
  });
});


// =========================================================
// 6. ACCOUNTS COMPLIANCE & BILLING CALENDAR ENDPOINTS
// =========================================================

const https = require('https');
const http = require('http');
const whatsappService = require('../services/whatsappService');
const accountsReminderService = require('../services/accountsReminderService');
const localWhatsAppService = require('../services/localWhatsAppService');
const calendarSyncService = require('../services/calendarSyncService');

/**
 * Robust RFC 5545 iCal (.ics) Event Parser for Google Calendar & Apple Calendar
 */
function parseICalContent(text) {
  if (!text || typeof text !== 'string') return [];
  const events = [];
  // Unfold folded lines (RFC 5545 specifies continuation lines begin with whitespace)
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  let cur = null;

  for (let rawLine of lines) {
    const line = rawLine.trim();
    if (line === 'BEGIN:VEVENT') {
      cur = {
        title: '',
        description: '',
        event_date: '',
        due_time: '17:00',
        amount: 0,
        fine_risk: '',
        is_critical: 0,
        event_category: 'general_task',
        google_event_id: ''
      };
    } else if (line === 'END:VEVENT') {
      if (cur && cur.title && cur.event_date) {
        // Smart auto-categorize based on title and description
        const combined = (cur.title + ' ' + cur.description).toLowerCase();
        if (combined.includes('gst') || combined.includes('tds') || combined.includes('tax') || 
            combined.includes('pf') || combined.includes('esi') || combined.includes('provident') || 
            combined.includes('roc') || combined.includes('challan')) {
          cur.event_category = 'statutory_tax';
          cur.is_critical = 1;
          cur.fine_risk = cur.fine_risk || 'Statutory compliance deadline. Late fees and penal interest apply under government regulations.';
        } else if (combined.includes('bill') || combined.includes('invoice') || combined.includes('kseb') || 
                   combined.includes('rent') || combined.includes('electricity') || combined.includes('vendor')) {
          cur.event_category = 'bill_payment';
          if (combined.includes('urgent') || combined.includes('fine') || combined.includes('disconnection')) {
            cur.is_critical = 1;
            cur.fine_risk = 'Disconnection notice or late payment surcharge applicable.';
          }
        } else if (combined.includes('audit') || combined.includes('return') || combined.includes('filing')) {
          cur.event_category = 'audit_filing';
          cur.is_critical = 1;
        }

        // Detect amounts e.g. Rs 5000, ₹50,000, 25000 INR
        const amtMatch = cur.description.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{2})?)/i) || 
                         cur.title.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{2})?)/i);
        if (amtMatch) {
          cur.amount = parseFloat(amtMatch[1].replace(/,/g, '')) || 0;
        }

        events.push(cur);
      }
      cur = null;
    } else if (cur) {
      if (line.startsWith('SUMMARY:')) {
        cur.title = line.substring(8).trim().replace(/\\,/g, ',').replace(/\\;/g, ';');
      } else if (line.startsWith('DESCRIPTION:')) {
        cur.description = line.substring(12).trim().replace(/\\n/g, '\n').replace(/\\,/g, ',');
      } else if (line.startsWith('UID:')) {
        cur.google_event_id = line.substring(4).trim();
      } else if (line.startsWith('DTSTART')) {
        const val = line.split(':')[1];
        if (val && val.length >= 8) {
          const y = val.substring(0, 4);
          const m = val.substring(4, 6);
          const d = val.substring(6, 8);
          cur.event_date = `${y}-${m}-${d}`;
          if (val.includes('T')) {
            const timePart = val.split('T')[1];
            if (timePart.length >= 4) {
              cur.due_time = `${timePart.substring(0, 2)}:${timePart.substring(2, 4)}`;
            }
          }
        }
      }
    }
  }
  return events;
}

/**
 * Fetch calendar feed text via HTTP/HTTPS with redirect support
 */
function fetchRemoteUrl(rawUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    let url = rawUrl.trim();
    if (url.startsWith('webcal://')) {
      url = 'https://' + url.substring(9);
    }

    const lib = url.startsWith('https') ? https : http;
    lib.get(url, { headers: { 'User-Agent': 'InterExt-ERP-Calendar-Sync/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        return resolve(fetchRemoteUrl(res.headers.location, maxRedirects - 1));
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return reject(new Error(`Remote server responded with status ${res.statusCode}`));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', (err) => reject(err));
  });
}

// 1. GET ALL ACCOUNTS CALENDAR EVENTS WITH STATISTICS
router.get('/calendar-events', (req, res) => {
  const { month, year, status, category, search } = req.query;
  let query = 'SELECT * FROM accounts_calendar_events WHERE 1=1';
  const params = [];

  if (month) {
    query += ' AND event_date LIKE ?';
    params.push(`${month}%`);
  } else if (year) {
    query += ' AND event_date LIKE ?';
    params.push(`${year}%`);
  }

  if (status && status !== 'all') {
    query += ' AND status = ?';
    params.push(status);
  }

  if (category && category !== 'all') {
    query += ' AND event_category = ?';
    params.push(category);
  }

  if (search && search.trim()) {
    query += ' AND (title LIKE ? OR description LIKE ? OR fine_risk LIKE ?)';
    const s = `%${search.trim()}%`;
    params.push(s, s, s);
  }

  query += ' ORDER BY event_date ASC, due_time ASC';

  db.all(query, params, (err, events) => {
    if (err) return res.status(500).json({ error: err.message });

    // Compute live dashboard compliance statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total_events,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as total_pending,
        SUM(CASE WHEN status = 'pending' AND (is_critical = 1 OR (fine_risk IS NOT NULL AND fine_risk != '')) THEN 1 ELSE 0 END) as critical_fines_count,
        SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END) as total_amount_due,
        SUM(CASE WHEN status = 'pending' AND event_date < date('now', 'localtime') THEN 1 ELSE 0 END) as overdue_count,
        SUM(CASE WHEN status = 'pending' AND event_date BETWEEN date('now', 'localtime') AND date('now', 'localtime', '+7 days') THEN 1 ELSE 0 END) as due_this_week_count,
        SUM(CASE WHEN status IN ('paid', 'completed') THEN 1 ELSE 0 END) as completed_count
      FROM accounts_calendar_events
    `;

    db.get(statsQuery, [], (sErr, stats) => {
      res.json({
        events: events || [],
        stats: stats || {
          total_events: 0,
          total_pending: 0,
          critical_fines_count: 0,
          total_amount_due: 0,
          overdue_count: 0,
          due_this_week_count: 0,
          completed_count: 0
        }
      });
    });
  });
});

// 2. CREATE A NEW CALENDAR EVENT / BILL DEADLINE
router.post('/calendar-events', async (req, res) => {
  const {
    title,
    description,
    event_category,
    event_date,
    due_time,
    amount,
    fine_risk,
    is_critical,
    status,
    recurrence,
    reminder_days,
    created_by_name,
    notify_whatsapp
  } = req.body;

  if (!title || !event_date) {
    return res.status(400).json({ error: 'Title and Event Date are required' });
  }

  const query = `
    INSERT INTO accounts_calendar_events (
      title, description, event_category, event_date, due_time, amount,
      fine_risk, is_critical, status, recurrence, reminder_days, created_by_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    title,
    description || '',
    event_category || 'statutory_tax',
    event_date,
    due_time || '17:00',
    parseFloat(amount) || 0,
    fine_risk || '',
    is_critical ? 1 : 0,
    status || 'pending',
    recurrence || 'none',
    parseInt(reminder_days) || 3,
    created_by_name || 'Accounts Staff'
  ];

  db.run(query, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    const newId = this.lastID;

    db.get('SELECT * FROM accounts_calendar_events WHERE id = ?', [newId], async (gErr, event) => {
      if (gErr) return res.status(500).json({ error: gErr.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('accounts_calendar_updated', { action: 'created', event });
      }

      let whatsappInfo = null;
      if (notify_whatsapp && !accountsReminderService.remindersPaused) {
        try {
          const settings = await new Promise(r => db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (e, row) => r(row)));
          const rawPhones = settings?.developer_whatsapp || process.env.DEVELOPER_PHONE || '';
          const targetPhones = whatsappService.cleanPhoneNumbers(rawPhones);
          if (targetPhones.length) {
            const msg = whatsappService.formatAccountsEventWhatsAppMessage(event, 'Developer');
            const dispatches = [];
            for (const p of targetPhones) {
              const autoRes = await whatsappService.sendAutomatedWhatsApp(p, msg, settings || {});
              dispatches.push({ phone: p, automated: autoRes });
            }
            db.run('UPDATE accounts_calendar_events SET whatsapp_sent_at = CURRENT_TIMESTAMP WHERE id = ?', [newId]);
            whatsappInfo = { phones: targetPhones, dispatches };
          }
        } catch (wErr) {
          console.warn('Could not dispatch initial WhatsApp:', wErr.message);
        }
      }

      res.status(201).json({
        message: 'Accounts calendar event created successfully',
        event,
        whatsapp: whatsappInfo
      });
    });
  });
});

// 3. UPDATE AN EVENT / MARK AS PAID OR COMPLETED
router.put('/calendar-events/:id', (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    event_category,
    event_date,
    due_time,
    amount,
    fine_risk,
    is_critical,
    status,
    recurrence,
    reminder_days,
    paid_ref
  } = req.body;

  let isPaidOrDone = status === 'paid' || status === 'completed';

  const query = `
    UPDATE accounts_calendar_events SET
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      event_category = COALESCE(?, event_category),
      event_date = COALESCE(?, event_date),
      due_time = COALESCE(?, due_time),
      amount = COALESCE(?, amount),
      fine_risk = COALESCE(?, fine_risk),
      is_critical = COALESCE(?, is_critical),
      status = COALESCE(?, status),
      recurrence = COALESCE(?, recurrence),
      reminder_days = COALESCE(?, reminder_days),
      paid_ref = COALESCE(?, paid_ref),
      paid_at = CASE WHEN ? = 1 AND paid_at IS NULL THEN CURRENT_TIMESTAMP ELSE paid_at END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    title,
    description,
    event_category,
    event_date,
    due_time,
    amount !== undefined ? parseFloat(amount) : null,
    fine_risk,
    is_critical !== undefined ? (is_critical ? 1 : 0) : null,
    status,
    recurrence,
    reminder_days !== undefined ? parseInt(reminder_days) : null,
    paid_ref,
    isPaidOrDone ? 1 : 0,
    id
  ];

  db.run(query, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_calendar_events WHERE id = ?', [id], (gErr, event) => {
      if (gErr) return res.status(500).json({ error: gErr.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('accounts_calendar_updated', { action: 'updated', event });
      }

      res.json({
        message: 'Accounts calendar event updated successfully',
        event
      });
    });
  });
});

// 4. DELETE AN EVENT
router.delete('/calendar-events/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM accounts_calendar_events WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) {
      io.emit('accounts_calendar_updated', { action: 'deleted', id });
    }

    res.json({ message: 'Accounts calendar event deleted successfully', id });
  });
});

// 5. GET CALENDAR SETTINGS (GOOGLE CALENDAR URL & DEVELOPER WHATSAPP)
router.get('/calendar-settings', (req, res) => {
  db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    const { remindersPaused } = accountsReminderService;
    if (row) row.auto_remind_whatsapp = remindersPaused ? 0 : Number(row.auto_remind_whatsapp);
    res.json({
      remindersPaused,
      settings: row || {
        id: 1,
        google_calendar_url: '',
        developer_whatsapp: '',
        auto_remind_whatsapp: remindersPaused ? 0 : 1,
        last_synced_at: null
      }
    });
  });
});

// 6. UPDATE CALENDAR SETTINGS
router.post('/calendar-settings', (req, res) => {
  let {
    google_calendar_url,
    developer_whatsapp,
    auto_remind_whatsapp,
    whatsapp_api_key,
    whatsapp_gateway_url,
    whatsapp_provider,
    auto_remind_time,
    reminder_days_before
  } = req.body;

  if (Array.isArray(developer_whatsapp)) {
    developer_whatsapp = developer_whatsapp.map(s => String(s).trim()).filter(Boolean).join(', ');
  } else if (typeof developer_whatsapp === 'string') {
    developer_whatsapp = developer_whatsapp.trim();
  }

  const query = `
    UPDATE accounts_calendar_settings SET
      google_calendar_url = COALESCE(?, google_calendar_url),
      developer_whatsapp = COALESCE(?, developer_whatsapp),
      auto_remind_whatsapp = COALESCE(?, auto_remind_whatsapp),
      whatsapp_api_key = COALESCE(?, whatsapp_api_key),
      whatsapp_gateway_url = COALESCE(?, whatsapp_gateway_url),
      whatsapp_provider = COALESCE(?, whatsapp_provider),
      auto_remind_time = COALESCE(?, auto_remind_time),
      reminder_days_before = COALESCE(?, reminder_days_before),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `;

  db.run(query, [
    google_calendar_url,
    developer_whatsapp,
    accountsReminderService.remindersPaused ? 0 : (auto_remind_whatsapp === undefined ? null : Number(Number(auto_remind_whatsapp) === 1)),
    whatsapp_api_key !== undefined ? whatsapp_api_key : null,
    whatsapp_gateway_url !== undefined ? whatsapp_gateway_url : null,
    whatsapp_provider !== undefined ? whatsapp_provider : null,
    auto_remind_time !== undefined ? auto_remind_time : null,
    reminder_days_before !== undefined ? Number(reminder_days_before) : null
  ], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', [], (gErr, row) => {
      if (gErr) return res.status(500).json({ error: gErr.message });
      res.json({
        message: 'Calendar settings updated successfully',
        settings: { ...row, auto_remind_whatsapp: Number(row.auto_remind_whatsapp) }
      });
    });
  });
});

// 7. SYNC FROM GOOGLE CALENDAR / IMPORT ICAL FEED
router.post('/calendar-sync', async (req, res) => {
  const { calendar_url, ics_content } = req.body;
  const targetUrl = calendar_url ? calendar_url.trim() : '';
  const io = req.app.get('io');

  try {
    if (ics_content) {
      const parsedEvents = calendarSyncService.parseICalContent(ics_content);
      const inserted = await calendarSyncService.syncEventsIntoDatabase(parsedEvents, 'iCal File Import');
      if (io) {
        io.emit('accounts_calendar_updated', { action: 'synced', imported_count: inserted });
      }
      return res.json({
        success: true,
        message: `Successfully imported ${inserted} events (${parsedEvents.length} total in feed)`,
        events_imported: inserted,
        total_in_feed: parsedEvents.length
      });
    }

    if (targetUrl) {
      const result = await calendarSyncService.fetchAndSyncCalendar(targetUrl, io);
      return res.json(result);
    }

    // If neither was provided, try syncing the currently saved URL
    const bgResult = await calendarSyncService.runBackgroundCalendarSync(io);
    return res.json(bgResult);
  } catch (err) {
    console.error('Calendar sync error:', err);
    res.status(500).json({ error: 'Failed to sync calendar feed: ' + err.message });
  }
});

// 8. DIRECT .ICS FILE UPLOAD ROUTE
router.post('/calendar-upload-ics', async (req, res) => {
  const { ics_text } = req.body;
  const io = req.app.get('io');

  try {
    if (!ics_text || typeof ics_text !== 'string') {
      return res.status(400).json({ error: 'No .ics content provided in upload' });
    }

    const parsedEvents = calendarSyncService.parseICalContent(ics_text);
    const inserted = await calendarSyncService.syncEventsIntoDatabase(parsedEvents, 'Manual .ics Upload');

    if (io) {
      io.emit('accounts_calendar_updated', { action: 'synced', imported_count: inserted });
    }

    return res.json({
      success: true,
      message: `Successfully imported ${inserted} new events (${parsedEvents.length} total in uploaded .ics file)`,
      events_imported: inserted,
      total_in_feed: parsedEvents.length
    });
  } catch (err) {
    console.error('Calendar upload error:', err);
    res.status(500).json({ error: 'Failed to parse and import .ics: ' + err.message });
  }
});

// 8. SEND WHATSAPP REMINDER FOR SPECIFIC EVENT
function validCalendarShare(ids, period) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= 1000 &&
    ids.every(id => Number.isSafeInteger(id) && id > 0) &&
    new Set(ids).size === ids.length &&
    typeof period === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(period);
}

async function loadCalendarShare(ids, period) {
  const rows = await new Promise((resolve, reject) => {
    db.all(`SELECT * FROM accounts_calendar_events WHERE id IN (${ids.map(() => '?').join(',')})
      ORDER BY event_date, due_time, id`, ids, (err, events) => err ? reject(err) : resolve(events || []));
  });
  if (rows.length !== ids.length || rows.some(event => !String(event.event_date).startsWith(period))) return null;
  return whatsappService.formatAccountsEventsSummary(rows, period);
}

router.post('/calendar-events/share-preview', async (req, res) => {
  const { ids, period } = req.body;
  if (!validCalendarShare(ids, period)) return res.status(400).json({ error: 'Choose events from one day or month.' });
  try {
    const message = await loadCalendarShare(ids, period);
    if (!message) return res.status(409).json({ error: 'Calendar events changed. Select them again.' });
    res.set('Cache-Control', 'no-store').json({ whatsapp_message: message });
  } catch {
    res.status(500).json({ error: 'Could not load calendar events.' });
  }
});

router.post('/calendar-events/share-whatsapp', async (req, res) => {
  const { ids, period, phone, preview_message } = req.body;
  const recipient = typeof phone === 'string' && /^[+\d ()-]+$/.test(phone) ? whatsappService.cleanPhoneNumber(phone) : '';
  if (!validCalendarShare(ids, period) || !/^[1-9]\d{9,14}$/.test(recipient) || typeof preview_message !== 'string') {
    return res.status(400).json({ error: 'Choose calendar events, review the preview and enter one valid WhatsApp number.' });
  }
  try {
    const message = await loadCalendarShare(ids, period);
    if (!message || message !== preview_message) return res.status(409).json({ error: 'Calendar events changed. Reopen the preview.' });
    const settings = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (err, row) => err ? reject(err) : resolve(row));
    });
    const result = await whatsappService.sendAutomatedWhatsApp(recipient, message, settings || {});
    const deliveryStatus = result.automated ? 'delivered' : 'logged';
    db.run(`INSERT INTO accounts_calendar_reminders_log
      (event_id, phone, recipient_name, reminder_type, message, status, gateway_response, sent_at)
      VALUES (NULL, ?, ?, 'manual_summary', ?, ?, ?, CURRENT_TIMESTAMP)`,
    [recipient, 'Accounts Team', message, deliveryStatus, result.error || result.reason || result.response || '']);
    res.json({ results: [{ phone: recipient, status: deliveryStatus, automated: result }] });
  } catch {
    res.status(502).json({ error: 'Could not confirm sending. Check the recipient chat before retrying.' });
  }
});

router.get('/calendar-events/:id/whatsapp-preview', (req, res) => {
  db.get('SELECT * FROM accounts_calendar_events WHERE id = ?', [req.params.id], (err, event) => {
    if (err) return res.status(500).json({ error: 'Could not load payment details.' });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.set('Cache-Control', 'no-store').json({
      whatsapp_message: whatsappService.formatAccountsEventWhatsAppMessage(event, 'Accounts Team')
    });
  });
});

router.post('/calendar-events/:id/send-whatsapp', (req, res) => {
  const { id } = req.params;
  const { phone, phones, recipient_name } = req.body;

  db.get('SELECT * FROM accounts_calendar_events WHERE id = ?', [id], async (err, event) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!event) return res.status(404).json({ error: 'Event not found' });

    const settings = await new Promise(r => db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (e, row) => r(row)));
    const rawPhones = phones || phone || settings?.developer_whatsapp || process.env.DEVELOPER_PHONE || '919876543210';
    const targetPhones = whatsappService.cleanPhoneNumbers(rawPhones);

    if (accountsReminderService.remindersPaused && targetPhones.length > 1) {
      return res.status(409).json({ error: 'Bulk WhatsApp reminders are paused. Select one recipient.' });
    }
    if (!targetPhones.length) {
      return res.status(400).json({ error: 'No valid phone numbers found for reminder' });
    }

    const recName = recipient_name || 'Accounts Team';
    const message = whatsappService.formatAccountsEventWhatsAppMessage(event, recName);
    if (typeof req.body.preview_message === 'string' && req.body.preview_message !== message) {
      return res.status(409).json({ error: 'Event details changed. Reopen the share window and review them.' });
    }
    
    const results = [];
    for (const p of targetPhones) {
      const autoResult = await whatsappService.sendAutomatedWhatsApp(p, message, settings || {});
      const deliveryStatus = autoResult.automated ? 'delivered' : (autoResult.error ? 'failed' : 'logged');
      const responseText = autoResult.response || autoResult.error || autoResult.reason || '';

      db.run(
        `INSERT INTO accounts_calendar_reminders_log (event_id, phone, recipient_name, reminder_type, message, status, gateway_response)
         VALUES (?, ?, ?, 'manual_trigger', ?, ?, ?)`,
        [id, p, recName, message, deliveryStatus, responseText]
      );

      results.push({
        phone: p,
        status: deliveryStatus,
        automated: autoResult
      });
    }

    db.run('UPDATE accounts_calendar_events SET whatsapp_sent_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);

    const io = req.app.get('io');
    if (io) {
      io.emit('accounts_calendar_updated', { action: 'whatsapp_sent', id, phones: targetPhones });
    }

    const anyDelivered = results.some(r => r.automated?.automated);
    const primaryPhone = targetPhones[0];
    const { apiUrl, shortUrl } = whatsappService.generateWhatsAppUrl(primaryPhone, message);

    res.json({
      message: anyDelivered 
        ? `WhatsApp notification delivered automatically to ${results.filter(r => r.automated?.automated).length} of ${targetPhones.length} recipient(s)`
        : `WhatsApp reminder logged for ${targetPhones.length} recipient(s)`,
      targetPhones,
      cleanPhone: primaryPhone,
      whatsapp_url: apiUrl,
      whatsapp_short_url: shortUrl,
      whatsapp_message: message,
      results
    });
  });
});

// 9. TEST WHATSAPP NOTIFICATION
router.post('/calendar/test-whatsapp', async (req, res) => {
  const { phone, phones } = req.body;
  const settings = await new Promise(r => db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (e, row) => r(row)));
  const rawPhones = phones || phone || settings?.developer_whatsapp || process.env.DEVELOPER_PHONE || '919876543210';
  const targetPhones = whatsappService.cleanPhoneNumbers(rawPhones);

  if (accountsReminderService.remindersPaused && targetPhones.length > 1) {
    return res.status(409).json({ error: 'Bulk WhatsApp reminders are paused. Select one recipient.' });
  }
  if (!targetPhones.length) {
    return res.status(400).json({ error: 'No valid phone numbers found for test alert' });
  }

  const message = '✅ *INTER EXT ERP — WhatsApp test*\n\nThis is a connection test from the Accounts Calendar. No payment or action is required.';

  const results = [];
  for (const p of targetPhones) {
    const autoResult = await whatsappService.sendAutomatedWhatsApp(p, message, settings || {});
    const deliveryStatus = autoResult.automated ? 'delivered' : (autoResult.error ? 'failed' : 'logged');
    const responseText = autoResult.response || autoResult.error || autoResult.reason || '';

    // Log test dispatch
    db.run(
      `INSERT INTO accounts_calendar_reminders_log (event_id, phone, recipient_name, reminder_type, message, status, gateway_response)
       VALUES (?, ?, ?, 'test_alert', ?, ?, ?)`,
      [null, p, 'Accounts Team', message, deliveryStatus, responseText]
    );

    results.push({
      phone: p,
      status: deliveryStatus,
      automated: autoResult
    });
  }

  const deliveredCount = results.filter(r => r.automated?.automated).length;
  const anyDelivered = deliveredCount > 0;
  const primaryPhone = targetPhones[0];
  const { apiUrl, shortUrl } = whatsappService.generateWhatsAppUrl(primaryPhone, message);

  res.json({
    message: anyDelivered 
      ? `Automated WhatsApp test reminder sent to ${deliveredCount} of ${targetPhones.length} number(s)!` 
      : `WhatsApp test alert ready for ${targetPhones.length} number(s)`,
    targetPhones,
    cleanPhone: primaryPhone,
    whatsapp_url: apiUrl,
    whatsapp_short_url: shortUrl,
    whatsapp_message: message,
    automated: results[0]?.automated,
    results
  });
});

// 10. MANUAL BATCH TRIGGER FOR AUTOMATED REMINDERS
router.post('/calendar/trigger-auto-reminders', async (req, res) => {
  if (accountsReminderService.remindersPaused) return res.status(409).json({ error: 'Automatic WhatsApp reminders are paused.' });
  try {
    const io = req.app.get('io');
    const result = await accountsReminderService.runAutomatedAccountsReminders(io);
    res.json({
      message: `Automated reminder batch check completed. Reminders sent: ${result.sentCount || 0}`,
      result
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. GET RECENT AUTOMATED REMINDER AUDIT LOGS
router.get('/calendar/reminders-log', (req, res) => {
  db.all('SELECT * FROM accounts_calendar_reminders_log ORDER BY id DESC LIMIT 50', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// 12. LOCAL WHATSAPP GATEWAY (BAILEYS MULTI-DEVICE PAIRING)
router.get('/calendar/whatsapp/gateway-status', (req, res) => {
  const status = localWhatsAppService.getLocalWhatsAppStatus();
  res.json(status);
});

router.post('/calendar/whatsapp/gateway-link', async (req, res) => {
  const io = req.app.get('io');
  localWhatsAppService.startLocalWhatsApp(io);
  const status = localWhatsAppService.getLocalWhatsAppStatus();
  res.json({ message: 'Initializing WhatsApp pairing...', ...status });
});

router.post('/calendar/whatsapp/gateway-unlink', async (req, res) => {
  const result = await localWhatsAppService.unlinkLocalWhatsApp();
  res.json(result);
});

module.exports = router;
