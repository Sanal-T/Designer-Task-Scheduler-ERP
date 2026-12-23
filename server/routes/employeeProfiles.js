const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../database');
const publicUser = require('../services/publicUser');
const access = require('../services/access');

router.param('userId', (req, res, next, id) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (!/^[1-9][0-9]*$/.test(id)) return res.status(400).json({ error: 'Invalid employee ID.' });
  if (!access.enabled || req.staff?.role === 'developer') return next();
  db.get('SELECT role FROM users WHERE id = ?', [id], (err, row) => {
    if (err) return res.sendStatus(500);
    if (!row) return res.sendStatus(404);
    if (row.role === 'developer') return res.sendStatus(403);
    next();
  });
});

// Ensure upload directory exists for employee documents & CVs
const employeeUploadsDir = path.join(__dirname, '../uploads/employees');
if (!fs.existsSync(employeeUploadsDir)) {
  fs.mkdirSync(employeeUploadsDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, employeeUploadsDir);
  },
  filename: (req, file, cb) => {
    const userId = req.params.userId || 'general';
    const docType = String(req.body.doc_type || 'doc').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
    const timestamp = Date.now();
    const cleanOrig = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `emp_${userId}_${docType}_${timestamp}_${cleanOrig}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB max file size
});

// Helper to broadcast socket updates
const broadcastUserUpdate = (req, user) => {
  try {
    const io = req.app.get('io');
    if (io) {
      io.emit('user_updated', publicUser(user));
    }
  } catch (err) {
    console.error('Socket broadcast error (employee profile):', err.message);
  }
};

// Official Corporate Hierarchy Reporting Manager Resolver
function getReportingManagerForUser(user, orgStructure = null) {
  if (!user || !user.name) return 'Manoj P M (Managing Director)';
  const n = user.name.toLowerCase().trim();

  // Sukanto Mishal reports strictly to Shinod N T (Signage Project Head)
  if (n.includes('sukanto')) {
    return 'Shinod N T (Signage Project Head)';
  }

  // James TM reports strictly to Manu Mahesh (Sales & Marketing Manager)
  if (n.includes('james')) {
    return 'Manu Mahesh (Sales & Marketing Manager)';
  }

  // Prasanth E M & Siju Thomas report strictly to Pratheesh K S (Project Head - Interior & Exterior)
  if (n.includes('prasanth') || n.includes('siju thomas') || n.includes('siju')) {
    return 'Pratheesh K S (Project Head - Interior & Exterior)';
  }

  // Sunil Aliyar & Vijesh A V report strictly to Remanan N N (Fabrication Manager)
  if (n.includes('sunil aliyar') || n.includes('vijesh')) {
    return 'Remanan N N (Fabrication Manager)';
  }

  // Remanan N N reports strictly to Pratheesh K S (Project Head - Interior & Exterior)
  if (n.includes('remanan')) {
    return 'Pratheesh K S (Project Head - Interior & Exterior)';
  }

  // If a dynamic orgStructure is supplied, find user's supervisor dynamically!
  if (orgStructure) {
    try {
      // 1. Direct reports to board
      const isDirectReport = (orgStructure.board?.directReports || []).some(
        dr => (dr.name || '').toLowerCase().trim() === n
      );
      if (isDirectReport) {
        return `${orgStructure.board?.leader || 'Manoj P M'} (${orgStructure.board?.designation || 'Managing Director'})`;
      }

      // 2. Operational heads report to Board Director
      const isOpHead = (orgStructure.operationalHeads || []).some(
        oh => (oh.name || '').toLowerCase().trim() === n
      );
      if (isOpHead) {
        return `${orgStructure.board?.leader || 'Manoj P M'} (${orgStructure.board?.designation || 'Managing Director'})`;
      }

      // 3. Division heads report to Board Director
      if (orgStructure.divisions) {
        for (const divKey of Object.keys(orgStructure.divisions)) {
          const div = orgStructure.divisions[divKey];
          if ((div.head || '').toLowerCase().trim() === n) {
            return `${orgStructure.board?.leader || 'Manoj P M'} (${orgStructure.board?.designation || 'Managing Director'})`;
          }

          // Check branches
          if (Array.isArray(div.branches)) {
            for (const branch of div.branches) {
              const branchLead = branch.lead || '';
              // If user is a branch lead, they report to the Division Head
              if (branchLead.toLowerCase().trim() === n) {
                return `${div.head} (${div.title || 'Division Head'})`;
              }

              // If user is inside branch team, drivers, operators, or productionTeam, they report to branch lead
              const isMember = (branch.team || []).some(m => (m.name || '').toLowerCase().trim() === n) ||
                               (branch.drivers || []).some(d => (d.name || '').toLowerCase().trim() === n) ||
                               (branch.operators || []).some(o => (o.name || '').toLowerCase().trim() === n) ||
                               (branch.productionTeam || []).some(p => (p.name || '').toLowerCase().trim() === n);

              if (isMember) {
                return branchLead 
                  ? `${branchLead} (${branch.title || 'Lead'})` 
                  : `${div.head} (${div.title || 'Division Head'})`;
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error resolving dynamic reporting manager from structure:', e.message);
    }
  }

  // Fallback defaults
  if (n.includes('anish kumar') || n.includes('manu mahesh') || n.includes('arjun') || n.includes('anusree')) {
    return 'Manoj P M (Managing Director)';
  }
  if (n.includes('pratheesh') || n.includes('shinod') || n.includes('ajeesh') || n.includes('rebeesh') || n.includes('sajitha') || n.includes('neethu shaiju')) {
    return 'Manoj P M (Managing Director)';
  }
  if (n.includes('binu') || n.includes('sunil c m')) {
    return 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)';
  }
  if (n.includes('gokul') || n.includes('sineesh')) {
    return 'George Thomas (Interior & Exterior Design Head)';
  }
  if (n.includes('deepthy')) {
    return 'George Thomas (Design Head) / Shyam Murali (Estimator)';
  }
  if (n.includes('george thomas') || n.includes('shyam murali') || n.includes('siju thomas') || n.includes('prasanth') || n.includes('remanan')) {
    return 'Pratheesh K S (Project Head - Interior & Exterior)';
  }
  if (n.includes('sunil aliyar') || n.includes('vijesh')) {
    return 'Remanan N N (Fabrication Manager)';
  }
  if (n.includes('bindhu') || n.includes('sino')) {
    return 'Rebeesh K S (Accounts & Finance Manager)';
  }
  if (n.includes('sreeja')) {
    return 'Ajeesh Vijayan (Purchase Manager)';
  }
  if (n.includes('mahin') || n.includes('ashik saji') || n.includes('stephin') || n.includes('rahul das')) {
    return 'Sreeja / Ajeesh Vijayan (Purchase Manager)';
  }
  if (n.includes('abhishek') || n.includes('ajith reghunath') || n.includes('niranjan') || n.includes('sona')) {
    return 'Shahana Jabbar (Signage Design Head) / Akhil P Kumar';
  }
  if (n.includes('shahana') || n.includes('akhil p kumar')) {
    return 'Shinod N T (Signage Project Head)';
  }
  if (n.includes('anandhu sunil') || n.includes('amith')) {
    return 'Sukanto Mishal (CNC Operator)';
  }
  if (n.includes('sukanto')) {
    return 'Shinod N T (Signage Project Head)';
  }
  if (n.includes('bimal') || n.includes('rajani kanta') || n.includes('raji kannan') || n.includes('rekha') || n.includes('niji')) {
    return 'Sukanto Mishal (CNC Operator / Lead)';
  }
  if (n.includes('ratheesh p r') || n.includes('arun p madhu')) {
    return 'Shinod N T (Signage Project Head)';
  }
  if (n.includes('james')) {
    return 'Manu Mahesh (Sales & Marketing Manager)';
  }
  if (n.includes('joshy') || n.includes('devadas') || n.includes('ratheesh k s') || n.includes('akash') || n.includes('rana')) {
    return 'Joshy / Shinod N T (Signage Project Head)';
  }

  return 'Manoj P M (Managing Director)';
}

// ---------------------------------------------------------------------------
// 1. GET FULL EMPLOYEE PROFILE
// ---------------------------------------------------------------------------
router.get('/:userId', (req, res) => {
  const { userId } = req.params;

  const isNum = !isNaN(userId) && String(userId).trim() !== '';
  const query = isNum 
    ? 'SELECT * FROM users WHERE id = ?' 
    : 'SELECT * FROM users WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))';
  const params = [userId];

  db.get(query, params, (userErr, user) => {
    if (userErr) return res.status(500).json({ error: userErr.message });
    if (!user) {
      // Graceful fallback for custom/new staff names
      const displayName = decodeURIComponent(String(userId).replace(/^staff_/, '').replace(/_/g, ' '));
      return res.json({
        user: { id: userId, name: displayName, role: 'employee', department: 'Operations' },
        profile: {
          employee_code: 'EMP-EXT',
          work_location: 'Inter Ext Pvt. Ltd. Office, Thodupuzha',
          designation: 'Staff Member',
          department: 'Operations',
          joining_date: '',
          reporting_manager: 'Manoj P M'
        },
        driver: null,
        promotions: [],
        documents: []
      });
    }

    // Fetch org structure to dynamically resolve real-time supervisor
    db.get("SELECT data FROM company_org_structure WHERE structure_key = 'primary_hierarchy'", [], (orgErr, orgRow) => {
      let orgStructure = null;
      if (orgRow && orgRow.data) {
        try { orgStructure = JSON.parse(orgRow.data); } catch (e) {}
      }

      // Determine official alphabetical sequence index (1 to 76)
      db.all('SELECT id FROM users ORDER BY LOWER(name) ASC', [], (allErr, allUsers) => {
        const alphaIndex = (allUsers || []).findIndex(u => Number(u.id) === Number(userId));
        const alphaId = alphaIndex !== -1 ? alphaIndex + 1 : user.id;
        const defaultEmpCode = `EMP-${String(alphaId).padStart(3, '0')}`;

        // Fetch Profile
        db.get('SELECT * FROM employee_profiles WHERE user_id = ?', [userId], (profErr, profile) => {
          if (profErr) return res.status(500).json({ error: profErr.message });

          // Fetch Driver info if mapped
          db.get('SELECT * FROM sourcing_drivers WHERE user_id = ? OR name = ?', [userId, user.name], (drvErr, driver) => {
            const dynamicManager = getReportingManagerForUser(user, orgStructure);

            // Construct profile: do NOT invent mock personal, address, family, or statutory info
            const defaultProfile = profile ? {
              ...profile,
              employee_code: profile.employee_code || defaultEmpCode,
              reporting_manager: (profile.reporting_manager && profile.reporting_manager !== 'Ajeesh Vijayan / Manoj P M')
                ? profile.reporting_manager 
                : dynamicManager
            } : {
              user_id: user.id,
              employee_code: defaultEmpCode,
              joining_date: user.created_at ? user.created_at.split(' ')[0] : '',
              dob: '',
              gender: '',
              blood_group: '',
              marital_status: '',
              fathers_name: '',
              current_address: '',
              permanent_address: '',
              city: '',
              district: '',
              state: '',
              pincode: '',
              primary_phone: user.phone || driver?.phone || '',
              alternate_phone: '',
              emergency_contact_name: '',
              emergency_contact_relation: '',
              emergency_contact_phone: driver?.emergency_contact || '',
              emergency_contact_address: '',
              designation: user.specialization || user.role || '',
              department: user.department || '',
              employment_type: 'Full-time Permanent',
              work_shift: 'Day Shift (9:00 AM - 6:00 PM)',
              work_location: 'Inter Ext Pvt. Ltd. Office, Thodupuzha',
              reporting_manager: dynamicManager,
              salary_ctc: '',
              bank_name: '',
              bank_account_no: '',
              bank_ifsc: '',
              bank_branch: '',
              aadhaar_no: '',
              pan_no: '',
              license_no: driver?.license_no || '',
              license_expiry: driver?.license_expiry || '',
              passport_no: '',
              uan_pf_no: '',
              esi_no: '',
              highest_qualification: '',
              experience_summary: '',
              skills: '',
              notes: ''
            };

        // Fetch Promotions
        db.all('SELECT * FROM employee_promotions WHERE user_id = ? ORDER BY effective_date DESC, id DESC', [userId], (promoErr, promotions) => {
          // Fetch Documents & Uploads
          db.all('SELECT * FROM employee_documents WHERE user_id = ? ORDER BY created_at DESC, id DESC', [userId], (docErr, documents) => {
            const docList = documents || [];

            // If profile fields are empty, auto-sync from uploaded statutory documents
            const aadhaarDoc = docList.find(d => (d.doc_type || '').toLowerCase() === 'aadhaar' || (d.title || '').toLowerCase().includes('aadhaar'));
            if ((!defaultProfile.aadhaar_no || !defaultProfile.aadhaar_no.trim()) && aadhaarDoc) {
              const cleanDigits = (aadhaarDoc.title || '').replace(/\D/g, '');
              defaultProfile.aadhaar_no = cleanDigits.length >= 10 ? aadhaarDoc.title.trim() : 'Document Uploaded';
            }

            const panDoc = docList.find(d => (d.doc_type || '').toLowerCase() === 'pan' || (d.title || '').toLowerCase().includes('pan'));
            if ((!defaultProfile.pan_no || !defaultProfile.pan_no.trim()) && panDoc) {
              defaultProfile.pan_no = (panDoc.title || '').trim().toUpperCase();
            }

            const licenseDoc = docList.find(d => (d.doc_type || '').toLowerCase() === 'driving_license' || (d.doc_type || '').toLowerCase() === 'license' || (d.title || '').toLowerCase().includes('license'));
            if ((!defaultProfile.license_no || !defaultProfile.license_no.trim()) && licenseDoc) {
              defaultProfile.license_no = (licenseDoc.title || '').trim();
            }

            // Fetch Work Report Metrics
            db.all('SELECT status, hours_spent FROM employee_work_reports WHERE user_id = ?', [userId], (repErr, reports) => {
              const repList = reports || [];
              const totalAllocations = repList.length;
              const reportsCompleted = repList.filter(r => r.status === 'reported' || r.status === 'completed').length;
              const hoursSpent = repList.reduce((sum, r) => sum + (Number(r.hours_spent) || 0), 0);

              res.json({
                user: publicUser(user),
                profile: defaultProfile,
                promotions: promotions || [],
                documents: docList,
                stats: {
                  totalAllocations,
                  reportsCompleted,
                  hoursSpent
                }
              });
            });
          });
        });
      });
    });
  });
});
});
});

// ---------------------------------------------------------------------------
// 2. PUT UPDATE / UPSERT EMPLOYEE PROFILE DETAILS
// ---------------------------------------------------------------------------
router.put('/:userId', (req, res) => {
  const { userId } = req.params;
  const p = req.body || {};

  db.get('SELECT * FROM users WHERE id = ?', [userId], (userErr, user) => {
    if (userErr) return res.status(500).json({ error: userErr.message });
    if (!user) return res.status(404).json({ error: 'Employee user not found' });

    // Sourcing access depends on the specialization stored in users.
    if (access.enabled && !access.permissions(req.staff).management) {
      p.designation = user.specialization;
      p.department = user.department;
    }

    // Check if profile exists
    db.get('SELECT id FROM employee_profiles WHERE user_id = ?', [userId], (checkErr, existing) => {
      let query, params;

      if (existing) {
        query = `
          UPDATE employee_profiles SET
            employee_code = ?, joining_date = ?, dob = ?, gender = ?, blood_group = ?, marital_status = ?, fathers_name = ?,
            current_address = ?, permanent_address = ?, city = ?, district = ?, state = ?, pincode = ?,
            primary_phone = ?, alternate_phone = ?,
            emergency_contact_name = ?, emergency_contact_relation = ?, emergency_contact_phone = ?, emergency_contact_address = ?,
            designation = ?, department = ?, employment_type = ?, work_shift = ?, work_location = ?, reporting_manager = ?, salary_ctc = ?,
            bank_name = ?, bank_account_no = ?, bank_ifsc = ?, bank_branch = ?,
            aadhaar_no = ?, pan_no = ?, license_no = ?, license_expiry = ?, passport_no = ?, uan_pf_no = ?, esi_no = ?,
            highest_qualification = ?, experience_summary = ?, skills = ?, notes = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ?
        `;
        params = [
          p.employee_code || null, p.joining_date || null, p.dob || null, p.gender || null, p.blood_group || null, p.marital_status || null, p.fathers_name || null,
          p.current_address || null, p.permanent_address || null, p.city || null, p.district || null, p.state || null, p.pincode || null,
          p.primary_phone || null, p.alternate_phone || null,
          p.emergency_contact_name || null, p.emergency_contact_relation || null, p.emergency_contact_phone || null, p.emergency_contact_address || null,
          p.designation || null, p.department || null, p.employment_type || null, p.work_shift || null, p.work_location || null, p.reporting_manager || null, p.salary_ctc || null,
          p.bank_name || null, p.bank_account_no || null, p.bank_ifsc || null, p.bank_branch || null,
          p.aadhaar_no || null, p.pan_no || null, p.license_no || null, p.license_expiry || null, p.passport_no || null, p.uan_pf_no || null, p.esi_no || null,
          p.highest_qualification || null, p.experience_summary || null, p.skills || null, p.notes || null,
          userId
        ];
      } else {
        query = `
          INSERT INTO employee_profiles (
            user_id, employee_code, joining_date, dob, gender, blood_group, marital_status, fathers_name,
            current_address, permanent_address, city, district, state, pincode,
            primary_phone, alternate_phone,
            emergency_contact_name, emergency_contact_relation, emergency_contact_phone, emergency_contact_address,
            designation, department, employment_type, work_shift, work_location, reporting_manager, salary_ctc,
            bank_name, bank_account_no, bank_ifsc, bank_branch,
            aadhaar_no, pan_no, license_no, license_expiry, passport_no, uan_pf_no, esi_no,
            highest_qualification, experience_summary, skills, notes
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?
          )
        `;
        params = [
          userId, p.employee_code || null, p.joining_date || null, p.dob || null, p.gender || null, p.blood_group || null, p.marital_status || null, p.fathers_name || null,
          p.current_address || null, p.permanent_address || null, p.city || null, p.district || null, p.state || null, p.pincode || null,
          p.primary_phone || null, p.alternate_phone || null,
          p.emergency_contact_name || null, p.emergency_contact_relation || null, p.emergency_contact_phone || null, p.emergency_contact_address || null,
          p.designation || null, p.department || null, p.employment_type || null, p.work_shift || null, p.work_location || null, p.reporting_manager || null, p.salary_ctc || null,
          p.bank_name || null, p.bank_account_no || null, p.bank_ifsc || null, p.bank_branch || null,
          p.aadhaar_no || null, p.pan_no || null, p.license_no || null, p.license_expiry || null, p.passport_no || null, p.uan_pf_no || null, p.esi_no || null,
          p.highest_qualification || null, p.experience_summary || null, p.skills || null, p.notes || null
        ];
      }

      db.run(query, params, function(err) {
        if (err) return res.status(500).json({ error: err.message });

        // Synchronize core user record in users table
        const updateUsersFields = [];
        const updateUsersParams = [];

        if (p.name && p.name.trim()) {
          updateUsersFields.push('name = ?');
          updateUsersParams.push(p.name.trim());
        }
        if (p.email !== undefined) {
          updateUsersFields.push('email = ?');
          updateUsersParams.push(p.email ? p.email.trim() : '');
        }
        if (p.primary_phone !== undefined || p.phone !== undefined) {
          const finalPhone = p.primary_phone || p.phone || '';
          updateUsersFields.push('phone = ?');
          updateUsersParams.push(finalPhone.trim());
        }
        if (p.designation) {
          updateUsersFields.push('specialization = ?');
          updateUsersParams.push(p.designation.trim());
        }
        if (p.department) {
          updateUsersFields.push('department = ?');
          updateUsersParams.push(p.department.trim());
        }

        if (updateUsersFields.length > 0) {
          updateUsersParams.push(userId);
          db.run(`UPDATE users SET ${updateUsersFields.join(', ')} WHERE id = ?`, updateUsersParams, () => {
            db.get('SELECT * FROM users WHERE id = ?', [userId], (uErr, updatedUser) => {
              if (updatedUser) broadcastUserUpdate(req, updatedUser);
            });
          });
        }

        db.get('SELECT * FROM employee_profiles WHERE user_id = ?', [userId], (pErr, updatedProfile) => {
          res.json({
            message: 'Employee profile updated successfully',
            profile: updatedProfile
          });
        });
      });
    });
  });
});

// ---------------------------------------------------------------------------
// 3. POST UPLOAD DOCUMENT (CV, Aadhaar Card, Driving License, Photo, etc.)
// ---------------------------------------------------------------------------
router.post('/:userId/documents', upload.single('file'), (req, res) => {
  const { userId } = req.params;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }

  const {
    doc_type = 'document',
    title = file.originalname,
    notes = '',
    uploaded_by = 'Management'
  } = req.body;

  const fileUrl = `/uploads/employees/${file.filename}`;

  const query = `
    INSERT INTO employee_documents (
      user_id, doc_type, title, file_name, original_name, file_url, file_size, mime_type, uploaded_by, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    userId,
    doc_type,
    title || file.originalname,
    file.filename,
    file.originalname,
    fileUrl,
    file.size,
    file.mimetype,
    uploaded_by,
    notes || null
  ];

  db.run(query, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;

    // Auto-update corresponding statutory identifier on employee_profiles if applicable
    const docLower = (doc_type || '').toLowerCase();
    const cleanTitle = (title || '').trim();
    if (docLower === 'aadhaar' || docLower === 'aadhaar_card') {
      const cleanDigits = cleanTitle.replace(/\D/g, '');
      const val = cleanDigits.length >= 10 ? cleanTitle : 'Uploaded (Verified Document)';
      db.run(`
        INSERT INTO employee_profiles (user_id, aadhaar_no)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE SET aadhaar_no = excluded.aadhaar_no
      `, [userId, val]);
    } else if (docLower === 'pan' || docLower === 'pan_card') {
      db.run(`
        INSERT INTO employee_profiles (user_id, pan_no)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE SET pan_no = excluded.pan_no
      `, [userId, cleanTitle.toUpperCase()]);
    } else if (docLower === 'license' || docLower === 'driving_license') {
      db.run(`
        INSERT INTO employee_profiles (user_id, license_no)
        VALUES (?, ?)
        ON CONFLICT(user_id) DO UPDATE SET license_no = excluded.license_no
      `, [userId, cleanTitle]);
    }

    db.get('SELECT * FROM employee_documents WHERE id = ?', [insertedId], (getErr, row) => {
      res.status(201).json({
        message: 'Document uploaded and attached to employee profile successfully',
        document: row
      });
    });
  });
});

// ---------------------------------------------------------------------------
// 4. DELETE DOCUMENT
// ---------------------------------------------------------------------------
router.delete('/:userId/documents/:docId', (req, res) => {
  const { userId, docId } = req.params;

  db.get('SELECT * FROM employee_documents WHERE id = ? AND user_id = ?', [docId, userId], (err, doc) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    // Remove file from disk if present
    const diskPath = path.join(employeeUploadsDir, doc.file_name);
    if (path.dirname(diskPath) === employeeUploadsDir && fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch (unlinkErr) {
        console.warn('Could not delete physical file:', unlinkErr.message);
      }
    }

    db.run('DELETE FROM employee_documents WHERE id = ?', [docId], (delErr) => {
      if (delErr) return res.status(500).json({ error: delErr.message });
      res.json({ message: 'Document removed successfully', docId: Number(docId) });
    });
  });
});

// ---------------------------------------------------------------------------
// 5. POST ADD PROMOTION / APPRAISAL RECORD
// ---------------------------------------------------------------------------
router.post('/:userId/promotions', (req, res) => {
  const { userId } = req.params;
  const {
    effective_date,
    previous_designation,
    new_designation,
    previous_department,
    new_department,
    promotion_type = 'Promotion',
    increment_amount,
    reason_notes,
    approved_by = 'Managing Director Manoj P M'
  } = req.body;

  if (!effective_date || !new_designation) {
    return res.status(400).json({ error: 'Effective date and New Designation are required.' });
  }

  const query = `
    INSERT INTO employee_promotions (
      user_id, effective_date, previous_designation, new_designation,
      previous_department, new_department, promotion_type, increment_amount, reason_notes, approved_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    userId,
    effective_date,
    previous_designation || null,
    new_designation,
    previous_department || null,
    new_department || null,
    promotion_type,
    increment_amount || null,
    reason_notes || null,
    approved_by
  ];

  db.run(query, params, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    const insertedId = this.lastID;

    // Automatically update current designation & department in employee_profiles and users
    if (new_designation) {
      db.run('UPDATE employee_profiles SET designation = ?, department = COALESCE(?, department) WHERE user_id = ?', [new_designation, new_department, userId]);
      db.run('UPDATE users SET specialization = ?, department = COALESCE(?, department) WHERE id = ?', [new_designation, new_department, userId], () => {
        db.get('SELECT * FROM users WHERE id = ?', [userId], (uErr, updatedUser) => {
          if (updatedUser) broadcastUserUpdate(req, updatedUser);
        });
      });
    }

    db.get('SELECT * FROM employee_promotions WHERE id = ?', [insertedId], (getErr, row) => {
      res.status(201).json({
        message: 'Promotion record logged successfully',
        promotion: row
      });
    });
  });
});

// ---------------------------------------------------------------------------
// 6. DELETE PROMOTION RECORD
// ---------------------------------------------------------------------------
router.delete('/:userId/promotions/:promoId', (req, res) => {
  const { userId, promoId } = req.params;

  db.run('DELETE FROM employee_promotions WHERE id = ? AND user_id = ?', [promoId, userId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Promotion record deleted', promoId: Number(promoId) });
  });
});

module.exports = router;
