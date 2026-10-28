/**
 * INTER EXT PVT LTD - OFFICIAL ORGANIZATIONAL HIERARCHY & REPORTING STRUCTURE
 * Based on Corporate Reporting Chart (2026)
 */

export const COMPANY_ORGANIZATION = {
  name: "INTER EXT PVT LTD",
  board: {
    title: "DIRECTORS",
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
        department: "Executive Management"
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
        title: "Admin & HR",
        name: "Anusree Subramanian",
        role: "manager",
        designation: "HR & Front Office Manager",
        department: "Administration & HR"
      }
    ]
  },

  operationalHeads: [
    {
      id: "complaints",
      title: "Complaints & Client Relations",
      name: "Neethu Shaiju",
      role: "management",
      designation: "Client Relations & Estimator",
      department: "Client Services",
      crossLiaison: ["Interior & Exterior Department", "Signage Department"]
    },
    {
      id: "interior_exterior_head",
      title: "Interior & Exterior Project Head",
      name: "Pratheesh K S",
      role: "management",
      designation: "Project Head - Interior & Exterior",
      department: "Interior & Exterior",
      managesDivision: "interior_exterior"
    },
    {
      id: "purchase_head",
      title: "Purchase Manager",
      name: "Ajeesh Vijayan",
      role: "management",
      designation: "Purchase & Sourcing Manager",
      department: "Purchase & Sourcing",
      assistants: ["Sreeja"],
      managesFleet: true
    },
    {
      id: "office_manager",
      title: "Office Manager",
      name: "Sajitha Manoj",
      role: "accounts",
      designation: "Office Manager",
      department: "Office Administration"
    },
    {
      id: "accounts_head",
      title: "Accounts & Finance Manager",
      name: "Rebeesh K S",
      role: "accounts",
      designation: "Accounts & Finance Manager",
      department: "Accounts & Finance",
      subordinates: ["Bindhu Jose", "Sino V K"]
    },
    {
      id: "signage_head",
      title: "Signage Project Head",
      name: "Shinod N T",
      role: "management",
      designation: "Project Head - Signage",
      department: "Signage",
      managesDivision: "signage"
    },
    {
      id: "housekeeping",
      title: "Housekeeping & Facility",
      name: "Housekeeping Lead",
      role: "employee",
      designation: "Facility Support",
      department: "Facility & Maintenance",
      subordinates: ["Binu", "Sunil C M"]
    }
  ],

  divisions: {
    interior_exterior: {
      id: "interior_exterior",
      title: "INTERIOR & EXTERIOR DEPARTMENT",
      head: "Pratheesh K S",
      designation: "Project Head",
      colorTheme: "amber",
      branches: [
        {
          id: "int_supervisor",
          title: "Interior Supervisor",
          lead: "Siju Thomas",
          coLead: "Prasanth E M",
          team: [
            { name: "Siju Thomas", designation: "Site Supervisor" },
            { name: "Prasanth E M", designation: "Site Supervisor" }
          ],
          vendorTrades: [
            { trade: "Electricians", type: "Vendor Contractors" },
            { trade: "Carpenters", type: "Vendor Contractors" },
            { trade: "Painters", type: "Vendor Contractors" },
            { trade: "Tile Workers", type: "Vendor Contractors" }
          ]
        },
        {
          id: "ext_supervisor",
          title: "Exterior Supervisor",
          lead: "Remanan N N",
          designation: "Exterior Supervisor",
          team: [
            { name: "Vijesh A V", designation: "Site Supervisor" },
            { name: "Sunil Aliyar", designation: "Senior Fabricator & Supervisor" }
          ],
          workforce: [
            { role: "Welders", group: "Complete Welders Team" },
            { role: "Fabricators", group: "Fabrication Unit" },
            { role: "Helpers", group: "Site Helpers" }
          ]
        },
        {
          id: "int_design_head",
          title: "Design Head",
          lead: "George Thomas",
          designation: "Senior Interior & Exterior Design Head",
          team: [
            { name: "Gokul K", designation: "Interior & Exterior Designer" },
            { name: "Sineesh Sasi", designation: "Interior & Exterior Designer" },
            { name: "Deepthy K C", designation: "Interior & Exterior Designer" }
          ]
        },
        {
          id: "int_estimator",
          title: "Estimator",
          lead: "Shyam Murali",
          designation: "Material Cost Manager & Estimator",
          team: [
            { name: "Deepthy K C", designation: "Assistant Estimator" }
          ]
        },
        {
          id: "int_accounts",
          title: "Accounts & Finance",
          lead: "Rebeesh K S",
          designation: "Accounts & Finance Manager",
          team: [
            { name: "Bindhu Jose", designation: "Accountant" },
            { name: "Sino V K", designation: "Accountant" }
          ]
        },
        {
          id: "int_purchase",
          title: "Purchase Manager",
          lead: "Ajeesh Vijayan",
          designation: "Purchase Manager",
          assistant: "Sreeja",
          drivers: [
            { name: "Mahin KJ", designation: "Fleet Driver" },
            { name: "Ashik Saji Sajeev", designation: "Fleet Driver" },
            { name: "Stephin Pious", designation: "Fleet Driver" },
            { name: "Rahul Das", designation: "Senior Logistics Officer" }
          ]
        },
        {
          id: "int_signage_liaison",
          title: "Signage Head (Cross-Liaison)",
          lead: "Shinod N T",
          designation: "Signage Project Head"
        }
      ]
    },

    signage: {
      id: "signage",
      title: "SIGNAGE DEPARTMENT",
      head: "Shinod N T",
      designation: "Project Head",
      colorTheme: "blue",
      branches: [
        {
          id: "sig_int_liaison",
          title: "Interior & Exterior Head (Liaison)",
          lead: "Pratheesh K S",
          designation: "Project Head"
        },
        {
          id: "sig_purchase",
          title: "Purchase Manager",
          lead: "Ajeesh Vijayan",
          designation: "Purchase Manager",
          assistant: "Sreeja",
          drivers: [
            { name: "Mahin KJ", designation: "Fleet Driver" },
            { name: "Ashik Saji Sajeev", designation: "Fleet Driver" },
            { name: "Stephin Pious", designation: "Fleet Driver" },
            { name: "Rahul Das", designation: "Senior Logistics Officer" }
          ]
        },
        {
          id: "sig_estimator",
          title: "Estimator",
          lead: "Neethu Shaiju",
          designation: "Estimator & Client Relations"
        },
        {
          id: "sig_design_head",
          title: "Signage Design Head",
          lead: "Shahana Jabbar",
          designation: "Senior Signage Design Head",
          team: [
            { name: "Abhishek Shaji", designation: "Signage Designer" },
            { name: "Ajith Reghunath", designation: "Signage Designer" },
            { name: "Niranjan Bose", designation: "Signage Designer" },
            { name: "Sona Francis", designation: "Signage Designer" }
          ]
        },
        {
          id: "sig_vehicle_branding",
          title: "Vehicle Branding Head",
          lead: "Akhil P Kumar",
          designation: "Vehicle Branding & Creative Head",
          team: [
            { name: "Abhishek Shaji", designation: "Branding Designer" },
            { name: "Ajith Reghunath", designation: "Branding Designer" },
            { name: "Niranjan Bose", designation: "Branding Designer" },
            { name: "Sona Francis", designation: "Branding Designer" }
          ]
        },
        {
          id: "sig_supervisors",
          title: "Supervisors & Machine Operations",
          lead: "Sunil (Sukanto Nishad)",
          designation: "Production Supervisor",
          operators: [
            { name: "Anandhu Sunil", designation: "CNC Machine Operator" },
            { name: "Sukanto Mishal", designation: "CNC Operator" }
          ],
          productionTeam: [
            { name: "Bimal Rava", designation: "Signage Production" },
            { name: "Ashik", designation: "Signage Production" },
            { name: "Rajani Kanta Sabar", designation: "Signage Production" },
            { name: "Raji Kannan", designation: "Signage Production" },
            { name: "Rekha Madhu", designation: "Signage Production" },
            { name: "Niji Manoj", designation: "Signage Production" }
          ]
        },
        {
          id: "sig_welders",
          title: "Signage Welders",
          lead: "Ratheesh P R",
          designation: "Lead Signage Welder",
          team: [
            { name: "Ratheesh P R", designation: "Signage Welder" },
            { name: "Arun P Madhu", designation: "Signage Fabrication Staff" }
          ]
        },
        {
          id: "sig_technicians",
          title: "Signage Technicians",
          lead: "Joshy",
          designation: "Senior Signage Technician",
          team: [
            { name: "Joshy", designation: "Senior Signage Technician" },
            { name: "Devadas E K", designation: "Signage Technician" },
            { name: "Ratheesh K S", designation: "Signage Technician" },
            { name: "Akash Rana", designation: "Signage Technician" },
            { name: "Nav Raj Rana", designation: "Signage Technician" },
            { name: "Raj Kumar Rana", designation: "Signage Technician" },
            { name: "Raju Rana", designation: "Signage Technician" },
            { name: "Pappu kumar Rana", designation: "Signage Technician" }
          ]
        }
      ]
    }
  }
};

/**
 * Helper to look up an employee's exact reporting manager and department in the corporate hierarchy
 */
export function getEmployeeReportingManager(employeeNameOrUser) {
  if (!employeeNameOrUser) return { reportingManager: 'Managing Director Manoj P M', department: 'Executive' };
  
  const name = typeof employeeNameOrUser === 'string' 
    ? employeeNameOrUser.toLowerCase().trim() 
    : (employeeNameOrUser.name || '').toLowerCase().trim();

  // 1. Direct Reports to Directors
  if (name.includes('anish kumar') || name.includes('manu mahesh') || name.includes('arjun') || name.includes('anusree')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Corporate Leadership' };
  }
  if (name.includes('pratheesh') || name.includes('shinod') || name.includes('ajeesh') || name.includes('rebeesh') || name.includes('sajitha')) {
    return { reportingManager: 'Manoj P M (Managing Director)', department: 'Executive Management' };
  }
  if (name.includes('binu') || name.includes('sunil c m')) {
    return { reportingManager: 'Sajitha Manoj (Office Manager)', department: 'Facility & Maintenance' };
  }

  // 2. Interior & Exterior Design Team -> George Thomas
  if (name.includes('gokul') || name.includes('sineesh')) {
    return { reportingManager: 'George Thomas (Design Head)', department: 'Interior & Exterior' };
  }
  if (name.includes('deepthy')) {
    return { reportingManager: 'George Thomas (Design Head) / Shyam Murali (Estimator)', department: 'Interior & Exterior' };
  }
  if (name.includes('george thomas')) {
    return { reportingManager: 'Pratheesh K S (Project Head)', department: 'Interior & Exterior' };
  }

  // 3. Interior & Exterior Supervisors & Sites -> Pratheesh K S
  if (name.includes('siju thomas') || name.includes('prasanth')) {
    return { reportingManager: 'Pratheesh K S (Interior & Exterior Project Head)', department: 'Interior & Exterior' };
  }
  if (name.includes('remanan') || name.includes('vijesh') || name.includes('sunil aliyar')) {
    return { reportingManager: 'Pratheesh K S (Interior & Exterior Project Head)', department: 'Interior & Exterior' };
  }

  // 4. Accounts & Finance Staff -> Rebeesh K S
  if (name.includes('bindhu') || name.includes('sino')) {
    return { reportingManager: 'Rebeesh K S (Accounts & Finance Manager)', department: 'Accounts & Finance' };
  }

  // 5. Purchase & Fleet Drivers -> Sreeja / Ajeesh Vijayan
  if (name.includes('sreeja')) {
    return { reportingManager: 'Ajeesh Vijayan (Purchase Manager)', department: 'Purchase & Sourcing' };
  }
  if (name.includes('mahin') || name.includes('ashik saji') || name.includes('stephin') || name.includes('rahul das')) {
    return { reportingManager: 'Sreeja / Ajeesh Vijayan (Purchase Manager)', department: 'Fleet & Logistics' };
  }

  // 6. Signage Design Team -> Shahana Jabbar & Akhil P Kumar
  if (name.includes('abhishek') || name.includes('ajith reghunath') || name.includes('niranjan') || name.includes('sona')) {
    return { reportingManager: 'Shahana Jabbar (Signage Design Head) / Akhil P Kumar', department: 'Signage' };
  }
  if (name.includes('shahana') || name.includes('akhil p kumar')) {
    return { reportingManager: 'Shinod N T (Signage Project Head)', department: 'Signage' };
  }

  // 7. Signage Machine Operators & Production -> Sunil / Sukanto Mishal
  if (name.includes('anandhu sunil') || name.includes('sukanto')) {
    return { reportingManager: 'Sunil / Sukanto Nishad (Production Supervisor)', department: 'Signage' };
  }
  if (name.includes('bimal') || name.includes('rajani kanta') || name.includes('raji kannan') || name.includes('rekha') || name.includes('niji')) {
    return { reportingManager: 'Sunil / Sukanto Nishad (Production Supervisor)', department: 'Signage' };
  }

  // 8. Signage Welders & Technicians -> Shinod N T / Joshy
  if (name.includes('ratheesh p r') || name.includes('arun p madhu')) {
    return { reportingManager: 'Shinod N T (Signage Project Head)', department: 'Signage' };
  }
  if (name.includes('joshy') || name.includes('devadas') || name.includes('ratheesh k s') || name.includes('akash') || name.includes('rana')) {
    return { reportingManager: 'Joshy / Shinod N T (Signage Project Head)', department: 'Signage' };
  }

  return { reportingManager: 'Manoj P M (Managing Director)', department: 'Operations' };
}
