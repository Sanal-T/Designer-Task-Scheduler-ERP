/**
 * INTER EXT PVT LTD - OFFICIAL ORGANIZATIONAL HIERARCHY & REPORTING STRUCTURE
 * Based on Corporate Flowchart:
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
 * └── Admin & HR Manager (Standalone direct report - no subordinates)
 */

export const COMPANY_ORGANIZATION = {
  name: "INTER EXT PVT LTD",
  board: {
    title: "Executive Board: DIRECTORS",
    leader: "Manoj P M",
    role: "director",
    designation: "Managing Director",
    directReports: [
      {
        id: "gm",
        title: "General Manager",
        name: "Anish Kumar",
        role: "management",
        designation: "General Manager",
        department: "Executive Management",
        subDepartments: [
          {
            id: "interior_exterior",
            title: "Interior & Exterior Head",
            name: "Pratheesh K S",
            branches: [
              { title: "Interior Supervisors", members: ["Siju Thomas", "Prasanth E M"] },
              { title: "Exterior Supervisors", members: ["Remanan N N", "Vijesh A V", "Sunil Aliyar"] },
              { title: "Interior Design", members: ["George Thomas", "Gokul K", "Sineesh Sasi", "Deepthy K C"] }
            ]
          },
          {
            id: "signage",
            title: "Signage Project Head",
            name: "Shinod N T",
            branches: [
              { title: "Signage Design", members: ["Shahana Jabbar", "Akhil P Kumar", "Abhishek Shaji", "Niranjan Bose", "Sona Francis"] },
              { title: "Production & CNC", members: ["Sunil (Sukanto Malhal)", "Anandhu Sunil", "Bimal Rana", "Rajani Kanta Sabar", "Raji Kannan", "Rekha Madhu", "Niji Manoj"] },
              { title: "Signage Welders", members: ["Ratheesh P R", "Arun P Madhu"] },
              { title: "Signage Technicians", members: ["Joshy Vasu", "Devadas E K", "Akash Rana", "Ratheesh K S", "Nav Raj Rana", "Raj Kumar Rana", "Raju Rana", "Pappu kumar Rana"] }
            ]
          },
          {
            id: "purchase",
            title: "Purchase Manager",
            name: "Ajeesh Vijayan",
            branches: [
              { title: "Fleet Drivers", members: ["Mahin KJ", "Ashik", "Stephin Pious", "Rahul Das"] }
            ]
          },
          {
            id: "complaints",
            title: "Complaints & Estimation",
            name: "Neethu Shaiju",
            branches: []
          },
          {
            id: "accounts",
            title: "Accounts & Finance Manager",
            name: "Rebeesh K S",
            branches: [
              { title: "Accounts Staff", members: ["Bindhu Jose", "Sino V K"] }
            ]
          },
          {
            id: "office",
            title: "Office Manager",
            name: "Sajitha Manoj",
            branches: [
              { title: "Housekeeping", members: ["Binu Ajith", "Sunil C M"] }
            ]
          }
        ]
      },
      {
        id: "sales_marketing",
        title: "Sales & Marketing Manager",
        name: "Manu Mahesh",
        role: "management",
        designation: "Sales & Marketing Manager",
        department: "Sales & Marketing"
      },
      {
        id: "ai_tech",
        title: "AI Engineer",
        name: "M S Arjun",
        role: "developer",
        designation: "AI Engineer & Systems Architect",
        department: "Engineering & Technology"
      },
      {
        id: "admin_hr",
        title: "Admin & HR Manager",
        name: "Admin & HR Manager",
        role: "manager",
        designation: "Admin & HR Manager",
        department: "Administration & HR",
        subDepartments: []
      }
    ]
  }
};

export function getEmployeeReportingManager(employeeNameOrUser) {
  if (!employeeNameOrUser) return { reportingManager: 'None (Apex Authority / Managing Director)', department: 'Executive Board', isApexHead: true };
  
  const user = typeof employeeNameOrUser === 'object' && employeeNameOrUser !== null ? employeeNameOrUser : {};
  const name = typeof employeeNameOrUser === 'string' 
    ? employeeNameOrUser.toLowerCase().trim() 
    : (user.name || '').toLowerCase().trim();
  const role = (user.role || '').toLowerCase().trim();
  const spec = (user.specialization || '').toLowerCase().trim();

  // Managing Director is the Apex Head — DOES NOT report to anyone (Sajitha Manoj is Office Manager)
  if (!name.includes('sajitha') && (name.includes('manoj p m') || name === 'manoj' || name === 'manoj pm' || role === 'director')) {
    return { 
      reportingManager: 'None (Apex Authority / Company Head)', 
      department: 'Executive Board of Governance',
      isApexHead: true,
      chain: ['Manoj P M (Managing Director - Apex Authority)']
    };
  }

  // 1. Dynamic Check from user.reports_to_id or user.reports_to_name
  if (user.reports_to_id || user.reports_to_name) {
    const rId = Number(user.reports_to_id);
    const rName = (user.reports_to_name || '').toLowerCase();
    if (rId === 18 || rName.includes('arjun')) {
      return {
        reportingManager: 'M S Arjun (AI Engineer & Systems Architect) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Engineering & Technology',
        supervisor: 'M S Arjun (AI Engineer & Systems Architect)',
        head: 'M S Arjun (AI Engineer & Systems Architect)',
        director: 'Manoj P M (Managing Director)',
        chain: ['M S Arjun (AI Engineer & Systems Architect)', 'Manoj P M (Managing Director)']
      };
    }
    if (rId === 27 || rName.includes('manu mahesh')) {
      return {
        reportingManager: 'Manu Mahesh (Sales & Marketing Manager) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Sales & Marketing',
        supervisor: 'Manu Mahesh (Sales & Marketing Manager)',
        head: 'Manu Mahesh (Sales & Marketing Manager)',
        director: 'Manoj P M (Managing Director)',
        chain: ['Manu Mahesh (Sales & Marketing Manager)', 'Manoj P M (Managing Director)']
      };
    }
    if (rId === 25 || rName.includes('anish kumar')) {
      return {
        reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Executive Management',
        supervisor: 'Anish Kumar (General Manager)',
        director: 'Manoj P M (Managing Director)',
        chain: ['Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
      };
    }
    if (rId === 21 || rName.includes('pratheesh')) {
      return {
        reportingManager: 'Pratheesh K S (Project Head - Interior & Exterior) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Interior & Exterior',
        supervisor: 'Pratheesh K S (Project Head - Interior & Exterior)',
        projectHead: 'Pratheesh K S (Project Head - Interior & Exterior)',
        generalManager: 'Anish Kumar (General Manager)',
        director: 'Manoj P M (Managing Director)',
        chain: ['Pratheesh K S (Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
      };
    }
    if (rId === 33 || rName.includes('shinod')) {
      return {
        reportingManager: 'Shinod N T (Signage Project Head) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Signage',
        supervisor: 'Shinod N T (Signage Project Head)',
        projectHead: 'Shinod N T (Signage Project Head)',
        generalManager: 'Anish Kumar (General Manager)',
        director: 'Manoj P M (Managing Director)',
        chain: ['Shinod N T (Signage Project Head)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
      };
    }
    if (rId === 34 || rName.includes('ajeesh')) {
      return {
        reportingManager: 'Ajeesh Vijayan (Purchase Manager) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
        department: user.department || 'Purchase & Sourcing',
        supervisor: 'Ajeesh Vijayan (Purchase Manager)',
        generalManager: 'Anish Kumar (General Manager)',
        director: 'Manoj P M (Managing Director)',
        chain: ['Ajeesh Vijayan (Purchase Manager)', 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
      };
    }
    if (user.reports_to_name) {
      return {
        reportingManager: `${user.reports_to_name} ➔ Manoj P M (Managing Director)`,
        department: user.department || 'Operations',
        supervisor: user.reports_to_name,
        director: 'Manoj P M (Managing Director)',
        chain: [user.reports_to_name, 'Manoj P M (Managing Director)']
      };
    }
  }

  // 2. Dynamic Check from Cached Organizational Structure
  try {
    const rawCache = typeof window !== 'undefined' ? localStorage.getItem('company_org_structure_cache') : null;
    if (rawCache) {
      const org = JSON.parse(rawCache);
      // Check direct reports (e.g. M S Arjun, Manu Mahesh, Admin & HR, etc.)
      const directReports = org?.board?.directReports || [];
      for (const dr of directReports) {
        const team = [...(dr.team || []), ...(dr.subordinates || [])];
        const isMember = team.some(m => {
          const mName = typeof m === 'string' ? m.toLowerCase().trim() : (m.name || '').toLowerCase().trim();
          return mName && (mName === name || name.includes(mName) || mName.includes(name));
        });
        if (isMember) {
          const supTitle = dr.designation || dr.title || 'Lead';
          return {
            reportingManager: `${dr.name} (${supTitle}) ➔ Manoj P M (Managing Director)`,
            department: dr.department || user.department || 'Engineering & Technology',
            supervisor: `${dr.name} (${supTitle})`,
            head: `${dr.name} (${supTitle})`,
            director: 'Manoj P M (Managing Director)',
            chain: [`${dr.name} (${supTitle})`, 'Manoj P M (Managing Director)']
          };
        }
      }
      // Check operational heads
      const opHeads = org?.operationalHeads || [];
      for (const head of opHeads) {
        const team = [...(head.subordinates || []), ...(head.assistants || []), ...(head.team || [])];
        const isMember = team.some(m => {
          const mName = typeof m === 'string' ? m.toLowerCase().trim() : (m.name || '').toLowerCase().trim();
          return mName && (mName === name || name.includes(mName) || mName.includes(name));
        });
        if (isMember) {
          return {
            reportingManager: `${head.name} (${head.title}) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)`,
            department: head.department || user.department || 'Operations',
            supervisor: `${head.name} (${head.title})`,
            generalManager: 'Anish Kumar (General Manager)',
            director: 'Manoj P M (Managing Director)',
            chain: [`${head.name} (${head.title})`, 'Anish Kumar (General Manager)', 'Manoj P M (Managing Director)']
          };
        }
      }
    }
  } catch (_) {}

  // Tier 1 Direct to Managing Director
  if (name.includes('anish kumar')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Executive Management' };
  }
  if (name.includes('manu mahesh')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Sales & Marketing' };
  }
  if (name.includes('james')) {
    return { reportingManager: 'Manu Mahesh (Sales & Marketing Manager) ➔ Manoj P M (Managing Director)', department: 'Sales & Marketing' };
  }
  if (name.includes('arjun')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Engineering & Technology' };
  }
  if (name.includes('anusree') || name.includes('admin & hr')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Administration & HR' };
  }

  // Under General Manager (Anish Kumar):
  
  // Accounts Staff & Accounts Manager -> General Manager (Anish Kumar)
  if (name.includes('bindhu') || name.includes('sino')) {
    return { reportingManager: 'Rebeesh K S (Accounts Manager) ➔ Anish Kumar (General Manager)', department: 'Accounts & Finance' };
  }
  if (name.includes('rebeesh')) {
    return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Accounts & Finance' };
  }

  // Housekeeping: Sunil C M & Binu Ajith -> Direct: Anish Kumar (General Manager) ➔ Forwarding: Manoj P M (Managing Director)
  if (name.includes('sunil c m') || name.includes('binu') || (name.includes('sunil') && spec.includes('house keeping')) || spec.includes('house keeping') || [79, 43].includes(Number(user.id))) {
    return {
      reportingManager: 'Direct Reporting: Anish Kumar (General Manager) ➔ Forwarding: Manoj P M (Managing Director)',
      department: 'Facility & Maintenance'
    };
  }
  if (name.includes('sajitha')) {
    return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Office Administration' };
  }

  // Purchase Manager (Ajeesh Vijayan), Assistant Purchase Manager (Sreeja) & Fleet Drivers
  if (name.includes('mahin') || name.includes('ashik') || name.includes('stephin') || name.includes('rahul das')) {
    return { reportingManager: 'Ajeesh Vijayan (Purchase & Fleet Manager) ➔ General Manager (Anish Kumar)', department: 'Fleet & Logistics' };
  }
  if (name.includes('sreeja')) {
    return { 
      reportingManager: 'Direct Reporting: Ajeesh Vijayan (Purchase Manager) ➔ Forwarding: Pratheesh K S (Project Head - Interior & Exterior) / Shinod N T (Project Head - Signage) / Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', 
      department: 'Purchase & Sourcing' 
    };
  }
  if (name.includes('ajeesh')) {
    return { 
      reportingManager: 'Direct Reporting: Pratheesh K S (Interior Head) / Shinod N T (Signage Head) / Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', 
      department: 'Purchase & Sourcing' 
    };
  }

  // Complaints & Estimation -> General Manager (Anish Kumar)
  if (name.includes('neethu shaiju')) {
    return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Complaints & Estimation' };
  }

  // Under Interior & Exterior Head (Pratheesh K S) -> General Manager (Anish Kumar)
  if (name.includes('pratheesh')) {
    return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Interior & Exterior' };
  }
  if (name.includes('siju thomas') || name.includes('prasanth')) {
    return { reportingManager: 'Pratheesh K S (Project Head - Interior & Exterior) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Interior & Exterior' };
  }
  if (name.includes('vijesh') || name.includes('sunil aliyar')) {
    return { reportingManager: 'Remanan N N (Fabrication Manager) ➔ Pratheesh K S (Project Head) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Fabrication & Welding' };
  }
  if (name.includes('remanan')) {
    return { reportingManager: 'Pratheesh K S (Project Head - Interior & Exterior) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Fabrication & Welding' };
  }
  // Interior & Exterior Designers (Deepthy K C, Gokul K, Sineesh Sasi)
  // Direct Reporting: George Thomas -> Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('deepthy') || name.includes('gokul') || name.includes('sineesh')) {
    return {
      reportingManager: 'George Thomas (Senior Interior & Exterior Designer) ➔ Pratheesh K S (Project Head) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
      department: 'Interior & Exterior',
      supervisor: 'George Thomas (Senior Interior & Exterior Designer)',
      projectHead: 'Pratheesh K S (Interior & Exterior Project Head)',
      generalManager: 'Anish Kumar (General Manager)',
      director: 'Manoj P M (Managing Director)',
      chain: [
        'George Thomas (Senior Interior & Exterior Designer)',
        'Pratheesh K S (Interior & Exterior Project Head)',
        'Anish Kumar (General Manager)',
        'Manoj P M (Managing Director)'
      ]
    };
  }

  // Senior Interior & Exterior Designer: George Thomas
  // Reports / Forwards to Pratheesh K S -> Anish Kumar -> Manoj P M
  if (name.includes('george thomas')) {
    return {
      reportingManager: 'Pratheesh K S (Interior & Exterior Project Head) ➔ Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)',
      department: 'Interior & Exterior',
      supervisor: 'Pratheesh K S (Interior & Exterior Project Head)',
      projectHead: 'Pratheesh K S (Interior & Exterior Project Head)',
      generalManager: 'Anish Kumar (General Manager)',
      director: 'Manoj P M (Managing Director)',
      chain: [
        'Pratheesh K S (Interior & Exterior Project Head)',
        'Anish Kumar (General Manager)',
        'Manoj P M (Managing Director)'
      ]
    };
  }

  // Under Signage Project Head (Shinod N T) -> General Manager (Anish Kumar)
  if (name.includes('shinod')) {
    return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Signage' };
  }
  if (name.includes('shahana') || name.includes('akhil') || name.includes('abhishek') || name.includes('niranjan') || name.includes('sona') || name.includes('ajith reghunath')) {
    return { reportingManager: 'Shinod N T (Signage Project Head) ➔ Anish Kumar (General Manager)', department: 'Signage' };
  }
  if (name.includes('anandhu sunil') || name.includes('amith')) {
    return { reportingManager: 'Sukanto Mishal (CNC Operator) ➔ Shinod N T (Signage Project Head)', department: 'Signage Production' };
  }
  if (name.includes('sukanto') || name.includes('bimal') || name.includes('rajani') || name.includes('raji') || name.includes('rekha') || name.includes('niji')) {
    return { reportingManager: 'Shinod N T (Signage Project Head) ➔ Anish Kumar (General Manager)', department: 'Signage Production' };
  }
  if (name.includes('ratheesh p r') || name.includes('arun p madhu')) {
    return { reportingManager: 'Shinod N T (Signage Project Head) ➔ Anish Kumar (General Manager)', department: 'Signage Production' };
  }
  if (name.includes('joshy') || name.includes('devadas') || name.includes('akash') || name.includes('ratheesh k s') || name.includes('rana')) {
    return { reportingManager: 'Shinod N T (Signage Project Head) ➔ Anish Kumar (General Manager)', department: 'Signage Technicians' };
  }

  return { reportingManager: 'Anish Kumar (General Manager) ➔ Manoj P M (Managing Director)', department: 'Operations' };
}
