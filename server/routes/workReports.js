const express = require('express');
const router = express.Router();
const db = require('../database');
const { resolveReportingChain } = require('../services/reportingHierarchyService');
const { seedCompanyWideReports } = require('../services/companyReportingSeed');

// GET all work reports with filters
router.get('/', (req, res) => {
  const { userId, allocatedById, status, targetDate, department, recipientId, includeReceived } = req.query;

  let query = `
    SELECT 
      r.*,
      u.name as employee_name,
      u.role as employee_role,
      u.specialization as employee_specialization,
      u.department as employee_department,
      u.phone as employee_phone,
      u.email as employee_email
    FROM employee_work_reports r
    LEFT JOIN users u ON r.user_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (userId) {
    const numId = Number(userId);
    const isSeniorSignage = (numId === 8 || numId === 10);
    const isGeorgeThomas = (numId === 13);
    const isPratheesh = (numId === 21);
    const isShinod = (numId === 33);
    const isAnish = (numId === 25);
    const isMD = (numId === 19);
    const isAjeesh = (numId === 34);
    const isFrontOffice = (numId === 16 || numId === 17);
    const isRemanan = (numId === 71);
    const isSunilAliyar = (numId === 85);
    const isVijesh = (numId === 81);
    const isWelderLead = (isSunilAliyar || isVijesh);
    const isSukanto = (numId === 75);
    const isSignTechLead = [51, 44, 83, 65].includes(numId);
    const isManuMahesh = (numId === 27);
    const isRebeesh = (numId === 30);

    if (includeReceived === 'true') {
      if (isAjeesh) {
        // Ajeesh Vijayan (id 34) is Purchase & Fleet Manager.
        // Receives all reports submitted by Sreeja (id 88) and the 4 drivers (41, 59, 63, 77),
        // plus his own personal reports, reports allocated by him, or where he is reviewer / recipient.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (88, 41, 59, 63, 77)
          OR r.department LIKE '%fleet%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isSeniorSignage) {
        // Akhil P Kumar (id 8) and Shahana Jabbar (id 10) are Senior Signage Designers.
        // They should receive:
        // 1. Their own personal reports / allocations
        // 2. Reports where they were selected as direct recipients
        // 3. Reports allocated by them
        // 4. All work reports submitted by Graphic Designers under them in the department (Ajith, Abhishek, Niranjan, Sona)
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (
            SELECT id FROM users 
            WHERE role = 'designer'
            AND (
              department LIKE '%signage%' 
              OR department LIKE '%graphic%' 
              OR specialization LIKE '%signage%' 
              OR specialization LIKE '%graphic%'
            )
            AND id NOT IN (8, 10)
          )
        )`;
        params.push(
          userId, 
          userId, 
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isGeorgeThomas) {
        // George Thomas (id 13) is Senior Interior & Exterior Designer.
        // Direct reporting route for Interior & Exterior Designers:
        // Deepthy K C (12), Gokul K (14), Sineesh Sasi (15) report directly to George Thomas.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (12, 14, 15)
        )`;
        params.push(
          userId, 
          userId,
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isPratheesh) {
        // Pratheesh K S (id 21) is Interior & Exterior Project Head.
        // Receives reports where he is reviewer, allocated by him, or forwarded to him from George Thomas or supervisors.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_project_head'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isShinod) {
        // Shinod N T (id 33) is Signage Project Head.
        // Receives reports where he is reviewer, allocated by him, or where selected_recipients includes him (including from Ajeesh Vijayan).
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_signage_head'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.department LIKE '%signage%'
          OR r.user_id IN (40, 66)
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isAnish) {
        // Anish Kumar (id 25) is General Manager.
        // Receives reports forwarded to GM or where he is current reviewer.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_gm'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isMD) {
        // Manoj P M (id 19) is Managing Director (Apex Authority).
        // Receives reports forwarded to MD or where he is reviewer.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_md'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isFrontOffice) {
        // Sreelakshmi R (id 16) and Neethu Vijayan (id 17) are Front Office Managers.
        // Receives reports where they are reviewer, forwarded to front office, allocated by them, or where selected_recipients includes them.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_front_office'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isWelderLead) {
        // Sunil Aliyar (id 85) and Vijesh A V (id 81) are Production Lead & Site Supervisor.
        // Receives reports submitted by Ajith Ravi (id 35) and welders where they are selected recipients, allocated by them, or current reviewer.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id = 35
          OR r.department LIKE '%fabrication%'
          OR r.department LIKE '%welding%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isRemanan) {
        // Remanan N N (id 71) is Fabrication Manager.
        // Receives reports forwarded to him, where he is reviewer, allocated by him, or from Fabrication & Welding team.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.current_reporting_stage = 'forwarded_to_fabrication_manager'
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (85, 81)
          OR r.department LIKE '%fabrication%'
          OR r.department LIKE '%welding%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isSukanto) {
        // Sukanto Mishal (id 75) is CNC Operator / Production Lead.
        // Receives reports submitted by all Sign Technicians (44, 48, 51, 54, 56, 57, 60, 61, 62, 64, 65, 67, 68, 83) and where he is selected recipient, reviewer, or allocator.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (44, 48, 51, 54, 56, 57, 60, 61, 62, 64, 65, 67, 68, 83, 39, 91)
          OR r.department LIKE '%signage%'
          OR r.department LIKE '%cnc%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isSignTechLead) {
        // Joshy Vasu (51), Devadas E K (44), Akash Rana (83), Ratheesh K S (65) are Lead Sign Technicians.
        // Receives reports submitted by subordinate Sign Technicians (Nav Raj Rana: 54, Pappu Kumar Rana: 57, Rahul R Nair: 60, Raj Kumar Rana: 61, Raju Rana: 64),
        // or where they are selected recipient, reviewer, or allocator.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR (r.user_id IN (54, 57, 60, 61, 64) AND (
            r.selected_recipients LIKE ? 
            OR r.selected_recipients LIKE ? 
            OR r.selected_recipients LIKE ?
            OR r.allocated_by_id = ?
            OR r.current_reviewer_id = ?
          ))
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`,
          userId,
          userId
        );
      } else if (isManuMahesh) {
        // Manu Mahesh (id 27) is Sales & Marketing Manager.
        // Receives all reports submitted by James TM (id 50) and Sales & Marketing team,
        // plus his own personal reports, reports allocated by him, or where he is reviewer / recipient.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id = 50
          OR r.department LIKE '%sales%'
          OR r.department LIKE '%marketing%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else if (isRebeesh) {
        // Rebeesh K S (id 30) is Accounts & Finance Manager.
        // Receives all reports submitted by Sino V K (id 29) and Accounts staff,
        // plus reports where he is reviewer, allocated by him, or selected as direct recipient.
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (29, 31)
          OR r.department LIKE '%account%'
          OR r.department LIKE '%finance%'
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`
        );
      } else {
        query += ` AND (
          r.user_id = ? 
          OR r.allocated_by_id = ? 
          OR r.current_reviewer_id = ?
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ? 
          OR r.selected_recipients LIKE ?
          OR r.user_id IN (SELECT id FROM users WHERE reports_to_id = ?)
        )`;
        params.push(
          userId, 
          userId, 
          userId,
          `%"id":${userId}%`, 
          `%"id": ${userId}%`, 
          `%"id":"${userId}"%`,
          userId
        );
      }
    } else {
      query += " AND r.user_id = ?";
      params.push(userId);
    }
  }
  if (recipientId) {
    query += " AND (r.selected_recipients LIKE ? OR r.allocated_by_id = ?)";
    params.push(`%"id":${recipientId}%`, recipientId);
  }
  if (allocatedById) {
    query += " AND r.allocated_by_id = ?";
    params.push(allocatedById);
  }
  if (status) {
    query += " AND r.status = ?";
    params.push(status);
  }
  if (targetDate) {
    query += " AND r.target_date = ?";
    params.push(targetDate);
  }
  if (department) {
    query += " AND (r.department = ? OR u.department = ?)";
    params.push(department, department);
  }

  query += " ORDER BY r.created_at DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// GET work reports summary statistics
router.get('/summary', (req, res) => {
  const query = `
    SELECT 
      user_id,
      COUNT(*) as total_allocated,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count,
      SUM(CASE WHEN status = 'reported' OR status = 'completed' THEN 1 ELSE 0 END) as completed_count,
      SUM(COALESCE(hours_spent, 0)) as total_hours_spent,
      MAX(report_submission_time) as last_report_time
    FROM employee_work_reports
    GROUP BY user_id
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// GET /api/work-reports/company-wide - All 75 employees across all departments
router.get('/company-wide', async (req, res) => {
  try {
    const { department, stage, date, search } = req.query;

    const allUsers = await new Promise((resolve) => {
      db.all("SELECT id, name, role, specialization, department, email, phone FROM users", [], (err, rows) => resolve(rows || []));
    });

    let query = `
      SELECT 
        r.*,
        u.name as employee_name,
        u.role as employee_role,
        u.specialization as employee_specialization,
        u.department as employee_department,
        u.phone as employee_phone,
        u.email as employee_email
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (department && department !== 'all') {
      query += " AND (r.department LIKE ? OR u.department LIKE ?)";
      params.push(`%${department}%`, `%${department}%`);
    }
    if (stage && stage !== 'all') {
      if (stage === 'awaiting') {
        query += " AND r.reviewed_at IS NULL";
      } else if (stage === 'reviewed') {
        query += " AND r.reviewed_at IS NOT NULL";
      }
    }
    if (date && date !== 'all') {
      query += " AND r.target_date = ?";
      params.push(date);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      query += " AND (r.title LIKE ? OR r.report_summary LIKE ? OR r.report_details LIKE ? OR u.name LIKE ?)";
      params.push(q, q, q, q);
    }

    query += " ORDER BY r.target_date DESC, r.created_at DESC";

    const rawReports = await new Promise((resolve, reject) => {
      db.all(query, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      });
    });

    // Enrich with reporting flow data
    const enrichedReports = rawReports.map(r => {
      const userObj = allUsers.find(u => u.id === r.user_id) || {
        name: r.employee_name,
        role: r.employee_role,
        specialization: r.employee_specialization,
        department: r.department || r.employee_department
      };
      const hierarchyInfo = resolveReportingChain(userObj);

      let storedFlow = {};
      if (r.reporting_flow_data) {
        try {
          storedFlow = JSON.parse(r.reporting_flow_data);
        } catch (e) {}
      }

      const flow = {
        ...hierarchyInfo,
        ...storedFlow,
        supervisor: hierarchyInfo.supervisor || storedFlow.supervisor,
        head: hierarchyInfo.head || storedFlow.head,
        chain: (storedFlow.chain && storedFlow.chain.length > 0) ? storedFlow.chain : hierarchyInfo.chain
      };

      const nameLower = (r.employee_name || '').toLowerCase();
      const deptLower = (r.department || r.employee_department || '').toLowerCase();
      const isTier1Direct = nameLower.includes('anish kumar') || 
                            nameLower.includes('manu mahesh') || 
                            nameLower.includes('arjun') || 
                            nameLower.includes('anusree') || 
                            nameLower.includes('admin & hr') ||
                            (r.employee_role === 'manager' && deptLower.includes('admin'));

      const isForwardedToMD = !isTier1Direct && (
        r.current_reporting_stage === 'forwarded_to_md' ||
        (r.current_reviewer_name === 'Manoj P M' && !isTier1Direct) ||
        Boolean(flow?.last_forwarded_by) ||
        (Array.isArray(flow?.history) && flow.history.some(h => h.action === 'forwarded_to_md'))
      );

      return {
        ...r,
        is_tier1_direct: isTier1Direct,
        is_forwarded_to_md: isForwardedToMD,
        reporting_flow: flow
      };
    });

    // Calculate Organization-wide and Departmental Metrics
    const totalReports = enrichedReports.length;
    const awaitingReview = enrichedReports.filter(r => !r.reviewed_at).length;
    const reviewed = enrichedReports.filter(r => r.reviewed_at).length;
    const totalHours = enrichedReports.reduce((sum, r) => sum + (Number(r.hours_spent) || 0), 0);
    const escalations = enrichedReports.filter(r => {
      const txt = (r.obstacles_remarks || '').trim();
      return txt && !/^(all nominal|nominal|none|nil|no issues|zero critical)/i.test(txt);
    }).length;

    // Department grouping counts
    const deptStats = {
      executive: enrichedReports.filter(r => {
        const n = (r.employee_name || '').toLowerCase();
        return n.includes('anish kumar') || n.includes('manu mahesh') || n.includes('arjun') || n.includes('anusree') || (r.employee_role === 'manager' && (r.department || '').toLowerCase().includes('admin'));
      }).length,
      interior_exterior: enrichedReports.filter(r => {
        const d = (r.department || '').toLowerCase();
        const n = (r.employee_name || '').toLowerCase();
        return (d.includes('interior') || d.includes('site')) && !n.includes('anish kumar') && !n.includes('manu mahesh') && !n.includes('arjun');
      }).length,
      signage: enrichedReports.filter(r => (r.department || '').toLowerCase().includes('signage') || (r.department || '').toLowerCase().includes('cnc')).length,
      purchase_fleet: enrichedReports.filter(r => (r.department || '').toLowerCase().includes('purchase') || (r.department || '').toLowerCase().includes('fleet')).length,
      accounts_finance: enrichedReports.filter(r => (r.department || '').toLowerCase().includes('accounts')).length,
      office_housekeeping: enrichedReports.filter(r => (r.department || '').toLowerCase().includes('facility') || (r.department || '').toLowerCase().includes('office')).length
    };

    const awaitingMDAction = enrichedReports.filter(r => {
      const isMD = r.current_reviewer_name === 'Manoj P M' || r.current_reporting_stage === 'forwarded_to_md' || r.current_reporting_stage === 'awaiting_md_review';
      return isMD && !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md';
    }).length;

    const underSupervisorReview = enrichedReports.filter(r => {
      const isMD = r.current_reviewer_name === 'Manoj P M' || r.current_reporting_stage === 'forwarded_to_md' || r.current_reporting_stage === 'awaiting_md_review';
      return !isMD && !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md';
    }).length;

    const forwardedCount = enrichedReports.filter(r => r.is_forwarded_to_md).length;
    const tier1Count = enrichedReports.filter(r => r.is_tier1_direct).length;

    res.json({
      reports: enrichedReports,
      kpis: {
        totalReports,
        tier1Count,
        forwardedCount,
        awaitingReview,
        awaitingMDAction,
        underSupervisorReview,
        reviewed,
        totalHours: Math.round(totalHours * 10) / 10,
        escalations
      },
      deptStats
    });
  } catch (err) {
    console.error('Error in /api/work-reports/company-wide:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/work-reports/submit - Submit daily work report for any employee
router.post('/submit', async (req, res) => {
  try {
    const {
      user_id,
      title,
      description = '',
      department = '',
      shift = 'Day Shift',
      target_date = new Date().toISOString().split('T')[0],
      hours_spent = 8.0,
      report_summary = '',
      report_details = '',
      materials_used = '',
      obstacles_remarks = '',
      report_status = 'completed_full',
      progress_percent = 100,
      selected_recipients = null
    } = req.body;

    if (!user_id || !title) {
      return res.status(400).json({ error: 'user_id and title are required' });
    }

    const user = await new Promise((resolve) => {
      db.get("SELECT id, name, role, specialization, department FROM users WHERE id = ?", [user_id], (err, r) => resolve(r));
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const flow = resolveReportingChain(user);
    const supervisorId = flow.supervisor ? flow.supervisor.id : 25;
    const supervisorName = flow.supervisor ? flow.supervisor.name : 'Anish Kumar';
    const finalDept = user.department || department || flow.department;
    const recipientsJson = selected_recipients 
      ? (typeof selected_recipients === 'string' ? selected_recipients : JSON.stringify(selected_recipients))
      : null;

    const query = `
      INSERT INTO employee_work_reports (
        user_id, allocated_by_id, allocated_by_name, title, description,
        department, category, priority, target_date, shift, status,
        progress_percent, report_summary, report_details, hours_spent,
        materials_used, obstacles_remarks, report_status, current_reporting_stage,
        current_reviewer_id, current_reviewer_name, reporting_flow_data,
        selected_recipients, report_submission_time
      ) VALUES (?, ?, ?, ?, ?, ?, 'daily_work', 'medium', ?, ?, 'reported', ?, ?, ?, ?, ?, ?, ?, 'forwarded_to_supervisor', ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `;

    const params = [
      user.id,
      supervisorId,
      supervisorName,
      title.trim(),
      description.trim(),
      finalDept,
      target_date,
      shift,
      progress_percent,
      report_summary.trim(),
      report_details.trim(),
      hours_spent,
      materials_used.trim(),
      obstacles_remarks.trim(),
      report_status,
      supervisorId,
      supervisorName,
      JSON.stringify(flow),
      recipientsJson
    ];

    db.run(query, params, function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const newId = this.lastID;
      db.get(`
        SELECT 
          r.*,
          u.name as employee_name,
          u.role as employee_role,
          u.specialization as employee_specialization,
          u.department as employee_department
        FROM employee_work_reports r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.id = ?
      `, [newId], (err, created) => {
        if (err) return res.status(500).json({ error: err.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('work_report_submitted', created);
        }

        res.status(201).json({
          ...created,
          reporting_flow: flow
        });
      });
    });
  } catch (err) {
    console.error('Error submitting work report:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/work-reports/:id/universal-review - Review by supervisor, head or MD
router.put('/:id/universal-review', (req, res) => {
  const { id } = req.params;
  const {
    review_notes = '',
    review_decision = 'approved',
    reviewer_id = 19,
    reviewer_name = 'Manoj P M',
    reviewer_role = 'director'
  } = req.body;

  const stage = reviewer_role === 'director' ? 'reviewed_by_md' : 'reviewed_by_supervisor';
  const status = review_decision === 'approved' ? 'completed' : 'in_progress';

  const query = `
    UPDATE employee_work_reports
    SET 
      review_notes = ?,
      current_reviewer_id = ?,
      current_reviewer_name = ?,
      current_reporting_stage = ?,
      status = ?,
      reviewed_at = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(query, [review_notes, reviewer_id, reviewer_name, stage, status, id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get(`
      SELECT 
        r.*,
        u.name as employee_name,
        u.role as employee_role,
        u.specialization as employee_specialization,
        u.department as employee_department
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `, [id], (err, updated) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_reviewed', updated);
        io.emit('work_report_updated', updated);
      }

      res.json(updated);
    });
  });
});

// GET /api/work-reports/executive-leadership - Direct reports to Managing Director (Tier-1 Leadership)
router.get('/executive-leadership', async (req, res) => {
  try {
    let directReportConfigs = [
      { id: 'gm', title: 'General Manager', name: 'Anish Kumar', department: 'Executive Management', defaultUserId: 25 },
      { id: 'sales_marketing', title: 'Sales & Marketing Manager', name: 'Manu Mahesh', department: 'Sales & Marketing', defaultUserId: 27 },
      { id: 'ai_tech', title: 'AI Engineer', name: 'M S Arjun', department: 'Engineering & Technology', defaultUserId: 18 },
      { id: 'admin_hr', title: 'Admin & HR', name: 'Admin & HR', department: 'Admin & HR', defaultUserId: 90 }
    ];

    const orgRow = await new Promise(resolve => {
      db.get("SELECT data FROM company_org_structure WHERE structure_key = 'primary_hierarchy'", [], (err, r) => resolve(r));
    });
    if (orgRow && orgRow.data) {
      try {
        const parsed = JSON.parse(orgRow.data);
        if (parsed.board && Array.isArray(parsed.board.directReports) && parsed.board.directReports.length > 0) {
          directReportConfigs = parsed.board.directReports.map((dr, idx) => ({
            id: dr.id || `dr_${idx}`,
            title: dr.title || 'Executive Lead',
            name: dr.name || (dr.title === 'Admin & HR' ? 'Admin & HR' : ''),
            department: dr.department || (dr.title === 'Admin & HR' ? 'Admin & HR' : 'Executive Management'),
            designation: dr.designation || dr.title
          }));
        }
      } catch (e) {}
    }

    const allUsers = await new Promise(resolve => {
      db.all("SELECT id, name, role, specialization, department, email, phone FROM users", [], (err, rows) => resolve(rows || []));
    });

    const resolvedExecutives = directReportConfigs.map(cfg => {
      let matchedUser = null;
      if (cfg.name && !cfg.name.toLowerCase().includes('sajitha')) {
        matchedUser = allUsers.find(u => (u.name || '').trim().toLowerCase() === cfg.name.trim().toLowerCase());
      }
      if (!matchedUser && (cfg.title === 'Admin & HR' || cfg.id === 'admin_hr')) {
        matchedUser = allUsers.find(u => 
          u.id === 90 ||
          (u.name || '').trim().toLowerCase() === 'admin & hr' ||
          (u.name || '').toLowerCase().includes('admin & hr') ||
          (u.specialization || '').toLowerCase().includes('admin & hr')
        );
      }
      if (!matchedUser && cfg.defaultUserId) {
        matchedUser = allUsers.find(u => u.id === cfg.defaultUserId);
      }
      return {
        ...cfg,
        user: matchedUser || null,
        userId: matchedUser ? matchedUser.id : null,
        name: matchedUser ? matchedUser.name : (cfg.name || 'Admin & HR'),
        department: matchedUser ? (matchedUser.department || cfg.department) : cfg.department,
        designation: matchedUser ? (matchedUser.specialization || cfg.title) : cfg.title
      };
    });

    const execUserIds = resolvedExecutives.map(e => e.userId).filter(Boolean);

    let reports = [];
    if (execUserIds.length > 0) {
      const placeholders = execUserIds.map(() => '?').join(',');
      reports = await new Promise((resolve, reject) => {
        db.all(`
          SELECT 
            r.*,
            u.name as employee_name,
            u.role as employee_role,
            u.specialization as employee_specialization,
            u.department as employee_department,
            u.phone as employee_phone,
            u.email as employee_email
          FROM employee_work_reports r
          LEFT JOIN users u ON r.user_id = u.id
          WHERE r.user_id IN (${placeholders})
          ORDER BY r.target_date DESC, r.created_at DESC
        `, execUserIds, (err, rows) => {
          if (err) return reject(err);
          resolve(rows || []);
        });
      });
    }

    // Auto-seed baseline operational reports if none exist
    if (process.env.REQUIRE_POSTGRES !== 'true' && reports.length === 0) {
      const todayIST = new Date().toISOString().split('T')[0];
      const seedData = [
        {
          userName: 'Anish Kumar',
          userRole: 'General Manager',
          title: 'Daily Plant Operations, Cross-Department Workflows & Escalation Review',
          description: 'Factory production line audit, site execution milestones, and inter-department coordination.',
          department: 'Executive Management',
          category: 'executive_oversight',
          priority: 'high',
          target_date: todayIST,
          shift: 'Day Shift (9:00 AM - 6:00 PM)',
          status: 'reported',
          progress_percent: 100,
          report_summary: 'Reviewed fabrication unit throughput, audited site delivery timelines for Kalamassery & Kaloor projects, and synchronized procurement approvals with purchase manager Ajeesh.',
          report_details: '1. Signage factory delivered 14 ACP frames on schedule.\n2. Coordinated with Interior project head Pratheesh on elevation 3D detailing timeline.\n3. Conducted shift safety briefing for CNC and fabrication personnel.\n4. Audited material requisition logs.',
          hours_spent: 8.5,
          materials_used: 'Standard fabrication consumables, aluminum extrusions, LED modules',
          obstacles_remarks: 'Minor 2-hour logistics delay in sheet delivery resolved with alternate vendor dispatch.',
          report_status: 'completed_full',
          current_reporting_stage: 'forwarded_to_md'
        },
        {
          userName: 'Manu Mahesh',
          userRole: 'Sales & Marketing Manager',
          title: 'Client Inquiries, Commercial Quotation Conversions & Pipeline Review',
          description: 'Client proposals follow-up, quotation approvals, architectural signage deal closing.',
          department: 'Sales & Marketing',
          category: 'sales_marketing',
          priority: 'high',
          target_date: todayIST,
          shift: 'Day Shift (9:00 AM - 6:00 PM)',
          status: 'reported',
          progress_percent: 100,
          report_summary: 'Followed up with 6 commercial architectural clients. Finalized confirmed quote QT-2026-095 (Greenfield Villas, ₹95,000) and generated advance invoice.',
          report_details: '1. Client presentation completed for Gokulam Builders retail signage.\n2. Two site survey estimations forwarded to estimator Neethu Shaiju.\n3. Digital campaign leads: 18 inquiries qualified, 4 scheduled for survey.',
          hours_spent: 7.5,
          materials_used: 'Commercial estimates & client presentation decks',
          obstacles_remarks: 'Client requesting expedited delivery on acrylic letters; confirmed production can accommodate without overtime.',
          report_status: 'completed_full',
          current_reporting_stage: 'forwarded_to_md'
        },
        {
          userName: 'M S Arjun',
          userRole: 'AI Engineer & Systems Architect',
          title: 'ERP Core Systems, Automation Triggers & WhatsApp Notification Health',
          description: 'Full stack ERP performance, database stability, socket event propagation, and automated compliance.',
          department: 'AI Department',
          category: 'engineering_technology',
          priority: 'medium',
          target_date: todayIST,
          shift: 'Day Shift (9:00 AM - 6:00 PM)',
          status: 'reported',
          progress_percent: 100,
          report_summary: 'Deployed zero-lag socket synchronization for master calendar, removed trial flags from compliance dispatches, and optimized mobile touch interactions.',
          report_details: '1. WhatsApp compliance dispatch gateway tested with 100% delivery.\n2. Roster and task synchronization latency reduced under 50ms.\n3. Automated database backup verified.\n4. Server health score: 99.8% uptime.',
          hours_spent: 8.0,
          materials_used: 'Cloud API gateways, Node.js production servers',
          obstacles_remarks: 'All automated background jobs nominal. Zero critical exceptions.',
          report_status: 'completed_full',
          current_reporting_stage: 'forwarded_to_md'
        },
        {
          userName: 'Anusree Subramanian',
          userRole: 'HR & Front Office Manager',
          title: 'Daily Workforce Roster, Front Office Visitors & Attendance Audit',
          description: 'Daily staff attendance, overtime approvals, front office visitor log, and administrative compliance.',
          department: 'Administration & HR',
          category: 'admin_hr',
          priority: 'medium',
          target_date: todayIST,
          shift: 'Day Shift (9:00 AM - 6:00 PM)',
          status: 'reported',
          progress_percent: 100,
          report_summary: '72 of 76 staff logged in on time. Monitored front office visitor register (12 vendor visits, 4 client consultations) and audited staff shift records.',
          report_details: '1. 4 welders approved for authorized overtime.\n2. Coordinated with driver fleet for dispatch fuel receipts.\n3. Office inventory and stationery replenished.\n4. ESI and statutory compliance records verified for end-of-month.',
          hours_spent: 8.0,
          materials_used: 'Office administrative resources, biometric logs',
          obstacles_remarks: 'One CNC operator on approved medical leave; shift cross-covered by assistant operator.',
          report_status: 'completed_full',
          current_reporting_stage: 'forwarded_to_md'
        }
      ];

      for (const item of seedData) {
        const u = allUsers.find(x => (x.name || '').includes(item.userName)) || allUsers.find(x => (x.specialization || '').includes('HR') || (x.department || '').includes('HR'));
        if (u) {
          await new Promise(resolve => {
            db.run(`
              INSERT INTO employee_work_reports (
                user_id, allocated_by_id, allocated_by_name, title, description,
                department, category, priority, target_date, shift, status,
                progress_percent, report_summary, report_details, hours_spent,
                materials_used, obstacles_remarks, report_status, current_reporting_stage,
                report_submission_time
              ) VALUES (?, 19, 'Manoj P M', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            `, [
              u.id, item.title, item.description, item.department, item.category, item.priority,
              item.target_date, item.shift, item.status, item.progress_percent, item.report_summary,
              item.report_details, item.hours_spent, item.materials_used, item.obstacles_remarks,
              item.report_status, item.current_reporting_stage
            ], () => resolve());
          });
        }
      }

      if (execUserIds.length > 0) {
        const placeholders = execUserIds.map(() => '?').join(',');
        reports = await new Promise((resolve) => {
          db.all(`
            SELECT 
              r.*,
              u.name as employee_name,
              u.role as employee_role,
              u.specialization as employee_specialization,
              u.department as employee_department,
              u.phone as employee_phone,
              u.email as employee_email
            FROM employee_work_reports r
            LEFT JOIN users u ON r.user_id = u.id
            WHERE r.user_id IN (${placeholders})
            ORDER BY r.target_date DESC, r.created_at DESC
          `, execUserIds, (err, rows) => resolve(rows || []));
        });
      }
    }

    const totalReports = reports.length;
    const awaitingReview = reports.filter(r => !r.reviewed_at && r.current_reporting_stage !== 'reviewed_by_md').length;
    const reviewed = reports.filter(r => r.reviewed_at || r.current_reporting_stage === 'reviewed_by_md').length;
    const totalHours = reports.reduce((sum, r) => sum + (Number(r.hours_spent) || 0), 0);
    const escalations = reports.filter(r => r.obstacles_remarks && r.obstacles_remarks.trim().length > 0).length;

    const executivesWithReports = resolvedExecutives.map(exec => {
      const execReports = reports.filter(r => Number(r.user_id) === Number(exec.userId));
      const latestReport = execReports.length > 0 ? execReports[0] : null;
      return {
        ...exec,
        reportsCount: execReports.length,
        latestReport
      };
    });

    res.json({
      executives: executivesWithReports,
      reports,
      kpis: {
        totalReports,
        awaitingReview,
        reviewed,
        totalHours: Math.round(totalHours * 10) / 10,
        escalations
      }
    });
  } catch (err) {
    console.error('Error fetching executive direct reports:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET single work report by ID
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT 
      r.*,
      u.name as employee_name,
      u.role as employee_role,
      u.specialization as employee_specialization,
      u.department as employee_department,
      u.phone as employee_phone
    FROM employee_work_reports r
    LEFT JOIN users u ON r.user_id = u.id
    WHERE r.id = ?
  `;

  db.get(query, [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Work report not found' });
    res.json(row);
  });
});

// POST allocate a new work report task
router.post('/', (req, res) => {
  const {
    user_id,
    allocated_by_id,
    allocated_by_name,
    title,
    description = '',
    department = '',
    category = 'daily_work',
    priority = 'medium',
    target_date = new Date().toISOString().split('T')[0],
    shift = 'Day Shift',
    status = 'pending',
    reporting_flow_data = null,
    selected_recipients = null
  } = req.body;

  if (!user_id || !title) {
    return res.status(400).json({ error: 'Employee (user_id) and work title are required' });
  }

  const recipientsJson = selected_recipients 
    ? (typeof selected_recipients === 'string' ? selected_recipients : JSON.stringify(selected_recipients))
    : null;

  const query = `
    INSERT INTO employee_work_reports (
      user_id, allocated_by_id, allocated_by_name, title, description,
      department, category, priority, target_date, shift, status, reporting_flow_data, selected_recipients
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    user_id,
    allocated_by_id || null,
    allocated_by_name || 'Management',
    title.trim(),
    description.trim(),
    department.trim(),
    category,
    priority,
    target_date,
    shift,
    status,
    reporting_flow_data ? JSON.stringify(reporting_flow_data) : null,
    recipientsJson
  ];

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const insertedId = this.lastID;
    db.get(`
      SELECT r.*, u.name as employee_name, u.role as employee_role, u.specialization as employee_specialization
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `, [insertedId], (err, newRecord) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_allocated', newRecord);
      }

      res.status(201).json(newRecord);
    });
  });
});

// PUT submit work report by employee
router.put('/:id/report', (req, res) => {
  const { id } = req.params;
  const {
    report_summary,
    report_details,
    hours_spent = 0,
    materials_used = '',
    obstacles_remarks = '',
    report_status = 'completed_full',
    progress_percent = 100,
    selected_recipients = null
  } = req.body;

  const now = new Date().toISOString();
  const finalStatus = (Number(progress_percent) >= 100 || report_status === 'completed_full') 
    ? 'reported' 
    : 'in_progress';

  const recipientsJson = selected_recipients 
    ? (typeof selected_recipients === 'string' ? selected_recipients : JSON.stringify(selected_recipients))
    : null;

  const query = `
    UPDATE employee_work_reports
    SET 
      report_summary = ?,
      report_details = ?,
      hours_spent = ?,
      materials_used = ?,
      obstacles_remarks = ?,
      report_status = ?,
      progress_percent = ?,
      status = ?,
      report_submission_time = ?,
      selected_recipients = COALESCE(?, selected_recipients),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    report_summary || '',
    report_details || '',
    hours_spent,
    materials_used,
    obstacles_remarks,
    report_status,
    progress_percent,
    finalStatus,
    now,
    recipientsJson,
    id
  ];

  db.run(query, params, function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    db.get(`
      SELECT r.*, u.name as employee_name, u.specialization as employee_specialization
      FROM employee_work_reports r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `, [id], (err, updated) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_submitted', updated);
      }

      res.json(updated);
    });
  });
});

// PUT Managing Director executive review & directives
router.put('/:id/md-review', (req, res) => {
  const { id } = req.params;
  const {
    review_notes = '',
    review_decision = 'approved',
    md_id = 19,
    md_name = 'Manoj P M'
  } = req.body;

  const statusMap = {
    'approved': 'completed',
    'directive_issued': 'in_progress',
    'acknowledged': 'completed'
  };
  const finalStatus = statusMap[review_decision] || 'completed';

  db.get('SELECT * FROM employee_work_reports WHERE id = ?', [id], (findErr, curr) => {
    if (findErr) return res.status(500).json({ error: findErr.message });
    if (!curr) return res.status(404).json({ error: 'Report not found' });

    let flowData = {};
    try {
      if (curr.reporting_flow_data) {
        flowData = JSON.parse(curr.reporting_flow_data);
      }
    } catch (e) {}

    const history = Array.isArray(flowData.history) ? [...flowData.history] : [];
    history.push({
      step: history.length + 1,
      action: review_decision === 'approved' ? 'signed_off' : 'directive_issued',
      by_id: md_id,
      by_name: md_name,
      by_role: 'Managing Director (Apex Authority)',
      notes: review_notes || (review_decision === 'approved' ? 'Signed off and approved.' : 'Executive directive issued.'),
      timestamp: new Date().toISOString()
    });
    flowData.history = history;

    const query = `
      UPDATE employee_work_reports
      SET 
        review_notes = ?,
        current_reviewer_id = ?,
        current_reviewer_name = ?,
        current_reporting_stage = 'reviewed_by_md',
        reporting_flow_data = ?,
        status = ?,
        reviewed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    db.run(query, [review_notes, md_id, md_name, JSON.stringify(flowData), finalStatus, id], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get(`
        SELECT r.*, u.name as employee_name, u.role as employee_role, u.specialization as employee_specialization, u.department as employee_department
        FROM employee_work_reports r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.id = ?
      `, [id], (err, updated) => {
        if (err) return res.status(500).json({ error: err.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('work_report_reviewed', updated);
          io.emit('work_report_updated', updated);
        }

        res.json(updated);
      });
    });
  });
});

// PUT Supervisor review & sign-off (Department Heads & Managers)
router.put('/:id/supervisor-review', (req, res) => {
  const { id } = req.params;
  const {
    supervisor_id,
    supervisor_name = 'Department Supervisor',
    supervisor_role = 'Department Head',
    review_notes = 'Approved by supervisor.',
    review_decision = 'approved'
  } = req.body;

  db.get('SELECT * FROM employee_work_reports WHERE id = ?', [id], (findErr, curr) => {
    if (findErr) return res.status(500).json({ error: findErr.message });
    if (!curr) return res.status(404).json({ error: 'Report not found' });

    let flowData = {};
    try {
      if (curr.reporting_flow_data) {
        flowData = JSON.parse(curr.reporting_flow_data);
      }
    } catch (e) {}

    const isReplyOnly = review_decision === 'reply' || review_decision === 'replied';
    const actionName = isReplyOnly ? 'replied_by_supervisor' : 'approved_by_supervisor';
    const targetStage = isReplyOnly ? (curr.current_reporting_stage || 'supervisor_replied') : 'approved_by_supervisor';
    const targetStatus = isReplyOnly ? (curr.status || 'reported') : 'completed';

    const history = Array.isArray(flowData.history) ? [...flowData.history] : [];
    history.push({
      step: history.length + 1,
      action: actionName,
      by_id: supervisor_id,
      by_name: supervisor_name,
      by_role: supervisor_role,
      notes: review_notes.trim() || (isReplyOnly ? 'Supervisor sent review feedback.' : 'Approved and verified by department supervisor.'),
      timestamp: new Date().toISOString()
    });
    flowData.history = history;
    if (isReplyOnly) {
      flowData.last_reply_by = supervisor_name;
      flowData.last_reply_at = new Date().toISOString();
      flowData.last_reply_notes = review_notes.trim();
    } else {
      flowData.supervisor_approved_by = supervisor_name;
      flowData.supervisor_approved_at = new Date().toISOString();
    }

    const query = `
      UPDATE employee_work_reports
      SET 
        current_reporting_stage = ?,
        current_reviewer_id = ?,
        current_reviewer_name = ?,
        review_notes = ?,
        reporting_flow_data = ?,
        status = ?,
        reviewed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    db.run(query, [targetStage, supervisor_id, supervisor_name, review_notes.trim(), JSON.stringify(flowData), targetStatus, id], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.get(`
        SELECT r.*, u.name as employee_name, u.role as employee_role, u.specialization as employee_specialization, u.department as employee_department
        FROM employee_work_reports r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.id = ?
      `, [id], (getErr, updated) => {
        if (getErr) return res.status(500).json({ error: getErr.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('work_report_reviewed', updated);
          io.emit('work_report_updated', updated);
        }

        res.json(updated);
      });
    });
  });
});

// PUT Forward report from supervisor / head to MD / higher tier
router.put('/:id/forward', (req, res) => {
  const { id } = req.params;
  const {
    forwarder_id,
    forwarder_name = 'Department Supervisor',
    forwarder_role = 'Department Head',
    forward_notes = '',
    target_stage = 'forwarded_to_md',
    target_reviewer_id = 19,
    target_reviewer_name = 'Manoj P M'
  } = req.body;

  db.get('SELECT * FROM employee_work_reports WHERE id = ?', [id], (findErr, curr) => {
    if (findErr) return res.status(500).json({ error: findErr.message });
    if (!curr) return res.status(404).json({ error: 'Report not found' });

    let flowData = {};
    try {
      if (curr.reporting_flow_data) {
        flowData = JSON.parse(curr.reporting_flow_data);
      }
    } catch (e) {}

    const history = Array.isArray(flowData.history) ? [...flowData.history] : [];
    
    // Add forward history step
    history.push({
      step: history.length + 1,
      action: target_stage || 'forwarded',
      by_id: forwarder_id,
      by_name: forwarder_name,
      by_role: forwarder_role,
      forwarded_to: target_reviewer_name,
      notes: forward_notes.trim() || `Forwarded to ${target_reviewer_name} for review and higher-tier sign-off.`,
      timestamp: new Date().toISOString()
    });

    flowData.history = history;
    flowData.last_forwarded_by = forwarder_name;
    flowData.last_forwarded_role = forwarder_role;
    flowData.last_forwarded_notes = forward_notes;
    flowData.last_forwarded_at = new Date().toISOString();

    const query = `
      UPDATE employee_work_reports
      SET 
        current_reporting_stage = ?,
        current_reviewer_id = ?,
        current_reviewer_name = ?,
        reporting_flow_data = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    db.run(query, [target_stage, target_reviewer_id, target_reviewer_name, JSON.stringify(flowData), id], function (updateErr) {
      if (updateErr) return res.status(500).json({ error: updateErr.message });

      db.get(`
        SELECT r.*, u.name as employee_name, u.role as employee_role, u.specialization as employee_specialization, u.department as employee_department
        FROM employee_work_reports r
        LEFT JOIN users u ON r.user_id = u.id
        WHERE r.id = ?
      `, [id], (getErr, updated) => {
        if (getErr) return res.status(500).json({ error: getErr.message });

        const io = req.app.get('io');
        if (io) {
          io.emit('work_report_forwarded', updated);
          io.emit('work_report_updated', updated);
        }

        res.json(updated);
      });
    });
  });
});

// PUT update work report details / review
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    priority,
    target_date,
    shift,
    status,
    progress_percent,
    review_notes,
    current_reviewer_id,
    current_reviewer_name,
    current_reporting_stage
  } = req.body;

  const query = `
    UPDATE employee_work_reports
    SET 
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      priority = COALESCE(?, priority),
      target_date = COALESCE(?, target_date),
      shift = COALESCE(?, shift),
      status = COALESCE(?, status),
      progress_percent = COALESCE(?, progress_percent),
      review_notes = COALESCE(?, review_notes),
      current_reviewer_id = COALESCE(?, current_reviewer_id),
      current_reviewer_name = COALESCE(?, current_reviewer_name),
      current_reporting_stage = COALESCE(?, current_reporting_stage),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    title, description, priority, target_date, shift, status,
    progress_percent, review_notes, current_reviewer_id, current_reviewer_name,
    current_reporting_stage, id
  ];

  db.run(query, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    db.get(`SELECT * FROM employee_work_reports WHERE id = ?`, [id], (err, updated) => {
      if (err) return res.status(500).json({ error: err.message });

      const io = req.app.get('io');
      if (io) {
        io.emit('work_report_updated', updated);
      }

      res.json(updated);
    });
  });
});

// DELETE work report allocation
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM employee_work_reports WHERE id = ?", [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    const io = req.app.get('io');
    if (io) {
      io.emit('work_report_deleted', { id: Number(id) });
    }

    res.json({ success: true, deletedId: Number(id) });
  });
});

module.exports = router;
