const db = require('../database');

/**
 * Resolves the hierarchical reporting chain for any employee
 * based on the EXACT company organizational flowchart:
 *
 * Executive Board: DIRECTORS (Manoj P M)
 * ├── General Manager (Anish Kumar)
 * │   ├── Interior & Exterior Head (Pratheesh K S)
 * │   │   ├── Interior Supervisors (Siju Thomas, Prasanth)
 * │   │   ├── Exterior Supervisors (Remanan, Vijesh, Sunil Aliyar)
 * │   │   └── Interior Design (George Thomas, Gokul, Sineesh, Deepthy)
 * │   ├── Signage Project Head (Shinod N T)
 * │   │   ├── Signage Design (Shahana Jabbar, Akhil, Abhishek, Niranjan)
 * │   │   ├── Production & CNC (Sunil Sukanto, Anandhu, Bimal, Rajani)
 * │   │   ├── Signage Welders (Ratheesh P R, Arun)
 * │   │   └── Signage Technicians (Joshy, Devadas, Akash, Ratheesh K S)
 * │   ├── Purchase Manager (Ajeesh Vijayan)
 * │   │   └── Fleet Drivers (Mahin, Ashik, Stephin, Rahul)
 * │   ├── Complaints & Estimation (Neethu Shaiju)
 * │   ├── Accounts & Finance Manager (Rebeesh K S)
 * │   │   └── Accounts Staff (Bindhu Jose, Sino V K)
 * │   └── Office Manager (Sajitha Manoj)
 * │       └── Housekeeping (Binu, Sunil C M)
 * ├── Sales & Marketing Manager (Manu Mahesh)
 * ├── AI Engineer (M S Arjun)
 * └── Admin & HR Manager (Standalone - reports directly to Directors)
 */

let cachedOrgStructure = null;

// Initialize or update cached org structure from DB
function refreshOrgStructureCache() {
  try {
    db.get("SELECT data FROM company_org_structure WHERE structure_key = 'primary_hierarchy'", [], (err, row) => {
      if (!err && row && row.data) {
        try {
          cachedOrgStructure = JSON.parse(row.data);
        } catch (e) {}
      }
    });
  } catch (err) {}
}
refreshOrgStructureCache();

function setCachedOrgStructure(data) {
  cachedOrgStructure = data;
}

function resolveReportingChain(user) {
  if (!user) {
    return {
      supervisor: null,
      head: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      executive: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Executive Board of Governance',
      isApexHead: true,
      chain: ['Manoj P M (Managing Director - Apex Authority)']
    };
  }

  const name = (user.name || '').toLowerCase().trim();
  const role = (user.role || '').toLowerCase().trim();
  const spec = (user.specialization || '').toLowerCase().trim();
  const dept = (user.department || '').toLowerCase().trim();
  const reportsToId = user.reports_to_id ? Number(user.reports_to_id) : null;

  // ==========================================
  // DYNAMIC RESOLUTION FROM ORG STRUCTURE / REPORTS_TO_ID
  // ==========================================

  // 1. Direct check for M S Arjun (AI Engineer - user.id === 18)
  const isUnderArjun = reportsToId === 18 || (
    cachedOrgStructure?.board?.directReports?.some(dr => 
      dr.id === 'ai_tech' && (
        (Array.isArray(dr.team) && dr.team.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name))))) ||
        (Array.isArray(dr.subordinates) && dr.subordinates.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name)))))
      )
    )
  );

  if (isUnderArjun && !name.includes('arjun')) {
    return {
      supervisor: { name: 'M S Arjun', title: 'AI Engineer & Systems Architect', id: 18 },
      head: { name: 'M S Arjun', title: 'AI Engineer & Systems Architect', id: 18 },
      executive: { name: 'M S Arjun', title: 'AI Engineer & Systems Architect', id: 18 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: user.department || 'Engineering & Technology',
      chain: [`${user.name} (${user.specialization || 'Engineering Staff'})`, 'M S Arjun (AI Engineer & Systems Architect)', 'Manoj P M (Managing Director)']
    };
  }

  // 2. Direct check for Manu Mahesh (Sales & Marketing - user.id === 27)
  const isUnderManu = reportsToId === 27 || (
    cachedOrgStructure?.board?.directReports?.some(dr => 
      dr.id === 'sales_marketing' && (
        (Array.isArray(dr.team) && dr.team.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name))))) ||
        (Array.isArray(dr.subordinates) && dr.subordinates.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name)))))
      )
    )
  );

  if (isUnderManu && !name.includes('manu mahesh')) {
    return {
      supervisor: { name: 'Manu Mahesh', title: 'Sales & Marketing Manager', id: 27 },
      head: { name: 'Manu Mahesh', title: 'Sales & Marketing Manager', id: 27 },
      executive: { name: 'Manu Mahesh', title: 'Sales & Marketing Manager', id: 27 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: user.department || 'Sales & Marketing',
      chain: [`${user.name} (${user.specialization || 'Sales Executive'})`, 'Manu Mahesh (Sales & Marketing Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // 3. Dynamic check across all direct reports in cached org structure
  if (cachedOrgStructure?.board?.directReports) {
    for (const dr of cachedOrgStructure.board.directReports) {
      const drName = (dr.name || '').toLowerCase().trim();
      if (!drName || drName === name) continue;

      const hasMember = (
        (Array.isArray(dr.team) && dr.team.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name))))) ||
        (Array.isArray(dr.subordinates) && dr.subordinates.some(m => (typeof m === 'string' ? m.toLowerCase().includes(name) : (m.name && m.name.toLowerCase().includes(name)))))
      );

      if (hasMember) {
        return {
          supervisor: { name: dr.name, title: dr.title || dr.designation, id: dr.userId || (dr.id === 'ai_tech' ? 18 : dr.id === 'sales_marketing' ? 27 : 25) },
          head: { name: dr.name, title: dr.title || dr.designation, id: dr.userId || (dr.id === 'ai_tech' ? 18 : dr.id === 'sales_marketing' ? 27 : 25) },
          executive: { name: dr.name, title: dr.title || dr.designation, id: dr.userId || (dr.id === 'ai_tech' ? 18 : dr.id === 'sales_marketing' ? 27 : 25) },
          director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
          department: user.department || dr.department || 'Operations',
          chain: [`${user.name}`, `${dr.name} (${dr.title || dr.designation})`, 'Manoj P M (Managing Director)']
        };
      }
    }
  }

  // ==========================================
  // APEX AUTHORITY: Managing Director (Manoj P M)
  // Managing Director is the Head of the Company and DOES NOT report to anyone.
  // Note: Sajitha Manoj is Office Manager, not MD.
  // ==========================================
  if (!name.includes('sajitha') && (name.includes('manoj p m') || name === 'manoj' || name === 'manoj pm' || role === 'director' || user.is_director)) {
    return {
      supervisor: null,
      head: { name: 'Manoj P M', title: 'Managing Director', id: user.id || 19 },
      executive: { name: 'Manoj P M', title: 'Managing Director', id: user.id || 19 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: user.id || 19 },
      department: 'Executive Board of Governance',
      isApexHead: true,
      chain: ['Manoj P M (Managing Director - Apex Authority)']
    };
  }

  // ==========================================
  // TIER 1: Standalone Direct Reports to DIRECTORS (Manoj P M)
  // ==========================================
  if (name.includes('anish kumar')) {
    return {
      supervisor: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      head: { name: 'Anish Kumar', title: 'General Manager', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: user.id },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Executive Management',
      chain: ['Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  if (name.includes('manu mahesh')) {
    return {
      supervisor: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      head: { name: 'Manu Mahesh', title: 'Sales & Marketing Manager', id: user.id },
      executive: { name: 'Manu Mahesh', title: 'Sales & Marketing Manager', id: user.id },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Sales & Marketing',
      chain: ['Manu Mahesh (Sales & Marketing Manager)', 'Manoj P M (Managing Director)']
    };
  }

  if (name.includes('arjun')) {
    return {
      supervisor: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      head: { name: 'M S Arjun', title: 'AI Engineer & Systems Architect', id: user.id },
      executive: { name: 'M S Arjun', title: 'AI Engineer & Systems Architect', id: user.id },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Engineering & Technology',
      chain: ['M S Arjun (AI Engineer & Systems Architect)', 'Manoj P M (Managing Director)']
    };
  }

  // Admin & HR Manager: Standalone direct report with NO ONE underneath
  if (name.includes('anusree') || spec.includes('hr manager') || (dept.includes('administration') && role === 'manager')) {
    return {
      supervisor: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      head: { name: user.name || 'Admin & HR Manager', title: 'Admin & HR Manager', id: user.id },
      executive: { name: user.name || 'Admin & HR Manager', title: 'Admin & HR Manager', id: user.id },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Administration & HR',
      chain: ['Admin & HR Manager', 'Manoj P M (Managing Director)']
    };
  }

  // ==========================================
  // ALL OPERATIONAL PILLARS UNDER GENERAL MANAGER (ANISH KUMAR)
  // ==========================================

  // 1. Accounts & Finance (Rebeesh K S) -> General Manager (Anish Kumar) -> Manoj P M
  if (name.includes('bindhu') || name.includes('sino')) {
    return {
      supervisor: { name: 'Rebeesh K S', title: 'Accounts & Finance Manager', id: 30 },
      head: { name: 'Rebeesh K S', title: 'Accounts & Finance Manager', id: 30 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Accounts & Finance',
      chain: [`${user.name} (Accounts Staff)`, 'Rebeesh K S (Accounts & Finance Manager)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }
  if (name.includes('rebeesh')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Rebeesh K S', title: 'Accounts & Finance Manager', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Accounts & Finance',
      chain: ['Rebeesh K S (Accounts & Finance Manager)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // 2. Housekeeping: Sunil C M & Binu Ajith -> Direct: Anish Kumar (General Manager) -> Forwarding: Manoj P M (Managing Director)
  if (name.includes('sunil c m') || name.includes('binu') || (name.includes('sunil') && spec.includes('house keeping')) || spec.includes('house keeping') || [79, 43].includes(Number(user.id))) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Facility & Maintenance',
      chain: [`${user.name} (House Keeping)`, 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }
  if (name.includes('sajitha')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Sajitha Manoj', title: 'Office Manager', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Office Administration',
      chain: ['Sajitha Manoj (Office Manager)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // 3. Purchase Manager (Ajeesh Vijayan), Assistant Purchase Manager (Sreeja) & Fleet Drivers
  if (name.includes('mahin') || name.includes('ashik') || name.includes('stephin') || name.includes('rahul das') || (dept.includes('fleet') && spec.includes('driver'))) {
    return {
      supervisor: { name: 'Ajeesh Vijayan', title: 'Purchase & Fleet Manager', id: 34 },
      head: { name: 'Ajeesh Vijayan', title: 'Purchase & Fleet Manager', id: 34 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Fleet & Logistics',
      chain: [`${user.name} (Fleet Driver)`, 'Ajeesh Vijayan (Purchase & Fleet Manager)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }
  if (name.includes('sreeja')) {
    return {
      supervisor: { name: 'Ajeesh Vijayan', title: 'Purchase & Fleet Manager', id: 34 },
      head: { name: 'Ajeesh Vijayan', title: 'Purchase & Fleet Manager', id: 34 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Purchase & Sourcing',
      chain: [
        'Sreeja (Assistant Purchase Manager)',
        'Direct: Ajeesh Vijayan (Purchase Manager)',
        'Forwarding: Pratheesh K S (Project Head - Interior & Exterior) / Shinod N T (Project Head - Signage) / Anish Kumar (General Manager)',
        'Forwarding: Manoj P M (Managing Director)'
      ]
    };
  }
  if (name.includes('ajeesh')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Ajeesh Vijayan', title: 'Purchase & Fleet Manager', id: 34 },
      directRecipients: [
        { id: 21, name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', role: 'Project Head' },
        { id: 33, name: 'Shinod N T', title: 'Signage Project Head', role: 'Project Head' },
        { id: 25, name: 'Anish Kumar', title: 'General Manager', role: 'General Manager' },
        { id: 16, name: 'Sreelakshmi R', title: 'Front Office Manager 1', role: 'Front Office' },
        { id: 17, name: 'Neethu Vijayan', title: 'Front Office Manager 2', role: 'Front Office' }
      ],
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Purchase & Sourcing',
      chain: [
        'Ajeesh Vijayan (Purchase & Fleet Manager)',
        'Direct: Pratheesh K S (Interior Head) / Shinod N T (Signage Head) / Anish Kumar (General Manager)',
        'Optional: Sreelakshmi R / Neethu Vijayan (Front Office)',
        'Manoj P M (Managing Director)'
      ]
    };
  }

  // 4. Complaints & Estimation (Neethu Shaiju) -> General Manager (Anish Kumar) -> Manoj P M
  if (name.includes('neethu shaiju') || spec.includes('complaints') || spec.includes('client relations')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Neethu Shaiju', title: 'Complaints & Estimation Lead', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Complaints & Estimation',
      chain: ['Neethu Shaiju (Complaints & Estimation)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // 5. Interior & Exterior Department (Head: Pratheesh K S) -> General Manager (Anish Kumar) -> Manoj P M
  if (name.includes('pratheesh')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Interior & Exterior',
      chain: ['Pratheesh K S (Interior & Exterior Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Interior Supervisors (Siju Thomas, Prasanth) -> Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('siju thomas') || name.includes('prasanth')) {
    return {
      supervisor: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Interior & Exterior',
      chain: [`${user.name} (Interior Supervisor)`, 'Pratheesh K S (Interior & Exterior Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Sunil Aliyar & Vijesh A V -> Remanan N N -> Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('vijesh') || name.includes('sunil aliyar')) {
    return {
      supervisor: { name: 'Remanan N N', title: 'Fabrication Manager', id: 71 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Fabrication & Welding',
      chain: [`${user.name} (Production Lead / Site Supervisor)`, 'Remanan N N (Fabrication Manager)', 'Pratheesh K S (Interior & Exterior Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Remanan N N -> Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('remanan')) {
    return {
      supervisor: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Fabrication & Welding',
      chain: ['Remanan N N (Fabrication Manager)', 'Pratheesh K S (Interior & Exterior Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Interior & Exterior Designers (Deepthy K C, Gokul K, Sineesh Sasi)
  // Direct Reporting: George Thomas -> Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('deepthy') || name.includes('gokul') || name.includes('sineesh') || (dept.includes('interior') && role === 'designer' && !name.includes('george thomas') && Number(user.id) !== 13)) {
    return {
      supervisor: { name: 'George Thomas', title: 'Senior Interior & Exterior Designer', id: 13 },
      seniorDesigner: { name: 'George Thomas', title: 'Senior Interior & Exterior Designer', id: 13 },
      projectHead: { name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', id: 21 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', id: 21 },
      generalManager: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Interior & Exterior',
      chain: [
        `${user.name} (Interior & Exterior Designer)`,
        'George Thomas (Senior Interior & Exterior Designer)',
        'Pratheesh K S (Interior & Exterior Project Head)',
        'Anish Kumar (General Manager)',
        'Manoj P M (Managing Director)'
      ]
    };
  }

  // George Thomas (Senior Interior & Exterior Designer)
  // Forwards / Reports to: Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('george thomas') || Number(user.id) === 13) {
    return {
      supervisor: { name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', id: 21 },
      projectHead: { name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', id: 21 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Project Head', id: 21 },
      generalManager: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Interior & Exterior',
      chain: [
        'George Thomas (Senior Interior & Exterior Designer)',
        'Pratheesh K S (Interior & Exterior Project Head)',
        'Anish Kumar (General Manager)',
        'Manoj P M (Managing Director)'
      ]
    };
  }

  // 6. Signage Department (Head: Shinod N T) -> General Manager (Anish Kumar) -> Manoj P M
  if (name.includes('shinod')) {
    return {
      supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: user.id },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage',
      chain: ['Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Signage Design (Shahana Jabbar, Akhil, Abhishek, Niranjan, Sona) -> Shinod N T -> Anish Kumar -> Manoj P M
  if (name.includes('shahana') || name.includes('akhil') || name.includes('abhishek') || name.includes('niranjan') || name.includes('sona') || name.includes('ajith reghunath') || (dept.includes('signage') && role === 'designer')) {
    return {
      supervisor: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage',
      chain: [`${user.name} (Signage Design)`, 'Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Anandhu Sunil & Amith -> Sukanto Mishal -> Shinod N T -> Anish Kumar -> Manoj P M
  if (name.includes('anandhu sunil') || name.includes('amith')) {
    return {
      supervisor: { name: 'Sukanto Mishal', title: 'CNC Operator', id: 75 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage Production',
      chain: [`${user.name} (Sign Technician)`, 'Sukanto Mishal (CNC Operator)', 'Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Production & CNC (Sunil Sukanto, Bimal, Rajani) -> Shinod N T -> Anish Kumar -> Manoj P M
  if (name.includes('sukanto') || name.includes('bimal') || name.includes('rajani') || name.includes('raji') || name.includes('rekha') || name.includes('niji') || dept.includes('cnc')) {
    return {
      supervisor: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage Production',
      chain: [`${user.name} (Production & CNC)`, 'Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Signage Welders (Ratheesh P R, Arun P Madhu) -> Shinod N T -> Anish Kumar -> Manoj P M
  if (name.includes('ratheesh p r') || name.includes('arun p madhu')) {
    return {
      supervisor: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage Production',
      chain: [`${user.name} (Signage Welder)`, 'Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Signage Technicians (Joshy, Devadas, Akash, Ratheesh K S, etc.) -> Shinod N T -> Anish Kumar -> Manoj P M
  if (name.includes('joshy') || name.includes('devadas') || name.includes('akash') || name.includes('ratheesh k s') || spec.includes('technician') || dept.includes('signage production')) {
    return {
      supervisor: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      head: { name: 'Shinod N T', title: 'Signage Project Head', id: 33 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Signage Technicians',
      chain: [`${user.name} (Signage Technician)`, 'Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // General Welders & Fabrication (under Pratheesh K S)
  if (spec.includes('welder') || dept.includes('fabrication')) {
    return {
      supervisor: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      head: { name: 'Pratheesh K S', title: 'Interior & Exterior Head', id: 21 },
      executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
      director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
      department: 'Fabrication & Welding',
      chain: [`${user.name} (Welder)`, 'Pratheesh K S (Interior & Exterior Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
    };
  }

  // Default fallback -> Anish Kumar -> Manoj P M
  return {
    supervisor: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
    head: { name: 'Pratheesh K S', title: 'Operations Head', id: 21 },
    executive: { name: 'Anish Kumar', title: 'General Manager', id: 25 },
    director: { name: 'Manoj P M', title: 'Managing Director', id: 19 },
    department: user.department || 'Operations',
    chain: [`${user.name}`, 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
  };
}

module.exports = {
  resolveReportingChain,
  setCachedOrgStructure,
  refreshOrgStructureCache
};
