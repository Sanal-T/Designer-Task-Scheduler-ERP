const db = require('../database');
const { resolveReportingChain } = require('./reportingHierarchyService');

async function seedCompanyWideReports() {
  const todayIST = new Date().toISOString().split('T')[0];

  // Check how many reports exist
  const existingReportsCount = await new Promise((resolve) => {
    db.get("SELECT COUNT(*) as cnt FROM employee_work_reports", [], (err, row) => {
      resolve(row ? row.cnt : 0);
    });
  });

  if (existingReportsCount >= 15) {
    console.log(`Company work reports already seeded (${existingReportsCount} reports found).`);
    return;
  }

  const allUsers = await new Promise((resolve) => {
    db.all("SELECT id, name, role, specialization, department FROM users", [], (err, rows) => resolve(rows || []));
  });

  const baselineReports = [
    // 1. Signage Department - CNC Operator
    {
      userName: 'Anandhu Sunil',
      title: 'CNC Router 3D Cutting for Acrylic Lettering & Aluminum Composite Panels',
      description: 'Precision machining of acrylic letters, ACP groove routing, and cut-file optimization.',
      department: 'Signage Production',
      category: 'cnc_operations',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Processed 22 acrylic lettering sets for retail signage and grooved 18 ACP sheets with zero tool bit wear.',
      report_details: '1. Executed CNC G-code paths for 3mm and 5mm imported cast acrylic sheets.\n2. Monitored suction bed vacuum pressure at 8.2 bar for zero vibration drift.\n3. Calibrated router spindle RPM at 18,000 for polished edge finishing.\n4. Cleaned machine dust extraction filters and lubricated X/Y linear guide rails.',
      materials_used: 'Cast Acrylic sheets (White/Black), 4mm ACP panels, 6mm carbide router endmills',
      obstacles_remarks: 'All automated background jobs running smoothly. Vacuum suction maintained optimal grip.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 2. Signage Department - Signage Technician
    {
      userName: 'Joshy Vasu',
      title: 'Kalamassery Hypermarket LED Modular Channel Letters Installation',
      description: 'On-site structural mounting, LED module inter-wiring, and waterproof silicone sealing.',
      department: 'Signage Technicians',
      category: 'site_installation',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.5,
      progress_percent: 100,
      report_summary: 'Completed main entrance 3D LED channel letter mounting and tested waterproof driver connections.',
      report_details: '1. Secured 24 individual alphabet modules on exterior MS framework using stainless steel fasteners.\n2. Wired 12V DC MeanWell power supplies with balanced load across 3 circuits.\n3. Conducted continuous 30-minute illumination test; uniform lumen output verified.\n4. Applied weather-resistant Dow Corning silicone sealant on all junction penetrations.',
      materials_used: 'Samsung 3-LED injection modules, 12V 400W waterproof power supplies, SS 304 fasteners, Dow Corning silicone',
      obstacles_remarks: 'Site electrical mains had minor voltage fluctuations; power stabilizer connected successfully.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 3. Signage Department - Signage Welder
    {
      userName: 'Ratheesh P R',
      title: 'Structural MS Frame Arc Welding for Roof Top Pylon Signboard',
      description: 'Cutting, tacking, and full penetration arc welding of heavy duty steel truss framework.',
      department: 'Signage Production',
      category: 'fabrication_welding',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Fabricated 20ft x 8ft heavy duty structural support grid with certified wind-load bracing.',
      report_details: '1. Cut 50x50mm MS square tubes to exact drawing specifications with 45-degree miter joints.\n2. Performed multi-pass shield metal arc welding on all load-bearing junction nodes.\n3. Ground weld beads smooth and audited for zero porosity.\n4. Coated completed framework with zinc chromate anti-rust primer.',
      materials_used: 'MS Square Pipes 50x50x3mm, E6013 Welding Electrodes, Zinc Chromate Red Oxide primer',
      obstacles_remarks: 'None. Welding jigs ensured 90-degree square alignment throughout fabrication.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 4. Signage Department - Signage Design Head
    {
      userName: 'Shahana Jabbar',
      title: 'Signage Vector Engineering, Print Nesting & Production Cut Files',
      description: 'Client artwork scale approval, LED module positioning layouts, and CNC vector DXF generation.',
      department: 'Signage',
      category: 'design_engineering',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 7.5,
      progress_percent: 100,
      report_summary: 'Generated CNC cut files for 3 architectural signage projects and verified illumination simulation.',
      report_details: '1. Converted client vector logo to millimeter-precise toolpaths in CorelDraw & ArtCAM.\n2. Computed optimal LED spacing to eliminate dark spots in translucent diffuser acrylic.\n3. Nested cutting sheets achieving 88% material utilization efficiency.\n4. Dispatched production packages to machine operator Anandhu Sunil.',
      materials_used: 'Vector CAD files, Color proof swatches, Layout templates',
      obstacles_remarks: 'All good. Material nesting layout approved by project head Shinod N T.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 5. Interior & Exterior - Project Head
    {
      userName: 'Pratheesh K S',
      title: 'Interior & Exterior Projects Schedule & Structural Quality Inspection',
      description: 'Project head site inspection, schedule adherence verification, and contractor coordination.',
      department: 'Interior & Exterior',
      category: 'project_oversight',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.5,
      progress_percent: 100,
      report_summary: 'Audited Kalamassery Villa interior milestones and coordinated exterior facade ACP delivery with plant.',
      report_details: '1. Conducted walkthrough at Greenfield Villa site; checked gypsum false ceiling alignment.\n2. Verified electrical conduit routing with supervisor Siju Thomas.\n3. Resolved exterior scaffolding safety clearances for facade crew.\n4. Synchronized material delivery timeline with Purchase Manager Ajeesh Vijayan.',
      materials_used: 'Site inspection audit checklists, Digital laser measuring tools',
      obstacles_remarks: 'Minor plumbing rework required on 1st floor master bathroom; contractor notified for rectification.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 6. Interior & Exterior - Interior Supervisor
    {
      userName: 'Siju Thomas',
      title: 'Villa Gypsum Ceiling Framing, Electrical Chasing & Vendor Alignment',
      description: 'Supervision of drywall framing, gypsum board installation, and subcontractor trade synchronization.',
      department: 'Site Operations',
      category: 'interior_supervision',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.5,
      progress_percent: 100,
      report_summary: 'Oversaw completion of living room cove lighting ceiling and coordinated electrical conduit inspection.',
      report_details: '1. Supervised GI channel ceiling grid installation over 650 sq.ft living area.\n2. Checked laser level alignment across perimeter moldings; zero sag verified.\n3. Synchronized electrician team for wiring recessed spot lights and LED profile strips.\n4. Verified fastener spacing at 150mm intervals as per interior architectural drawings.',
      materials_used: 'Saint-Gobain Gyproc boards, GI Perimeter channels, Drywall screws, Fiber tape',
      obstacles_remarks: 'None. Subcontractor workforce deployed on schedule.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 7. Interior & Exterior - Exterior Supervisor
    {
      userName: 'Remanan N N',
      title: 'Structural Steel Pergola Fabrication & Exterior Cladding Alignment',
      description: 'Exterior elevation framing, ACP wall cladding, and weatherproofing audit.',
      department: 'Fabrication & Welding',
      category: 'exterior_supervision',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Installed exterior entrance canopy framing and aligned first tier of charcoal ACP louvers.',
      report_details: '1. Anchored main canopy steel brackets into RCC beams with M12 chemical fasteners.\n2. Checked vertical plumb and horizontal level of all structural columns.\n3. Directed exterior welding crew (Sunil Aliyar & Vijesh) on fillet joints.\n4. Conducted water spray test on flashing seams; zero leakage confirmed.',
      materials_used: 'Hilti chemical anchor bolts, 100x50mm MS rectangular tubes, Weather silicone',
      obstacles_remarks: 'Work proceeded smoothly. Heavy afternoon rain anticipated; outdoor welding completed during morning window.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 8. Interior & Exterior - Design Head
    {
      userName: 'George Thomas',
      title: '3D Architectural Elevation Visualization & Realistic Material Renders',
      description: 'Exterior facade photorealistic rendering, client walk-through animation, and lighting design.',
      department: 'Interior & Exterior',
      category: 'design_engineering',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Completed high-definition 4K elevation renders for Greenfield Villas and submitted for client sign-off.',
      report_details: '1. Modeled contemporary facade with wooden texture louvers and CNC patterned screens.\n2. Simulated warm white 3000K LED warm wash illumination on exterior stone cladding.\n3. Generated high-resolution day and dusk lighting perspectives.\n4. Forwarded approved design drawings to estimator Shyam Murali.',
      materials_used: '3ds Max, V-Ray render engine, Corona textures',
      obstacles_remarks: 'Client requested warmer timber tone; textures revised and updated within 1 hour.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 9. Interior & Exterior - Estimator
    {
      userName: 'Shyam Murali',
      title: 'Bill of Quantities (BOQ) & Commercial Costing for Architectural Facade',
      description: 'Material quantity takeoff, vendor price comparison, and comprehensive quote generation.',
      department: 'Executive Management',
      category: 'commercial_costing',
      priority: 'medium',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 7.5,
      progress_percent: 100,
      report_summary: 'Prepared detailed commercial BOQ for 1,400 sq.ft elevation cladding and finalized gross margin sheet.',
      report_details: '1. Measured net surface area from architectural elevation CAD drawings.\n2. Factored 8% wastage allowance on premium exterior grade ACP sheets.\n3. Calculated structural steel weight and hardware consumables cost.\n4. Submitted pricing summary to Sales & Marketing Manager Manu Mahesh.',
      materials_used: 'Estimation spreadsheets, Architectural CAD layouts',
      obstacles_remarks: 'None. Current material market indices verified with Purchase Manager Ajeesh.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 10. Purchase Manager
    {
      userName: 'Ajeesh Vijayan',
      title: 'Vendor Price Negotiations, Raw Material Procurement & Fuel Allocation',
      description: 'Procurement of aluminum extrusions, acrylic stock, fleet fuel disbursements, and vendor orders.',
      department: 'Executive Management',
      category: 'purchase_procurement',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Procured 40 sheets of high-grade cast acrylic with 5% vendor rebate and optimized driver routes.',
      report_details: '1. Audited factory raw material inventory levels; ordered buffer stock for weekend production.\n2. Approved purchase requisitions for CNC router bits and welding consumables.\n3. Verified vehicle diesel fuel logs for 4 commercial delivery pickup trucks.\n4. Coordinated urgent delivery dispatch with fleet driver Mahin KJ.',
      materials_used: 'Purchase orders, Material test certificates, Fuel voucher receipts',
      obstacles_remarks: 'One supplier quoted high freight surcharge; renegotiated delivery to factory gate at standard rate.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 11. Logistics & Fleet Driver
    {
      userName: 'Mahin KJ',
      title: 'Logistics Fleet Dispatch - Material Transport from Central Warehouse to Site',
      description: 'Safe transport of fragile signage modules, aluminum composite panels, and site offloading.',
      department: 'Fleet & Logistics',
      category: 'logistics_transport',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Executed 3 delivery trips across Kalamassery & Kakkanad sites with zero transit damage.',
      report_details: '1. Loaded 16 padded crates containing acrylic LED letters at central warehouse.\n2. Secured cargo with ratchet tie-down straps; verified load distribution.\n3. Safely delivered and offloaded cargo at Kalamassery commercial project site.\n4. Recorded trip mileage: 82 km traversed; fuel log and toll receipts submitted.',
      materials_used: 'Commercial pickup truck KL-07-BW-4120, Ratchet cargo straps, Padded blankets',
      obstacles_remarks: 'Heavy traffic at Edappally junction caused 20-minute delay; site supervisor notified in advance.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 12. Accounts & Finance Manager
    {
      userName: 'Rebeesh K S',
      title: 'Daily Cash Flow Verification, Vendor Invoice Audits & Advance Reconciliations',
      description: 'Corporate ledger reconciliation, commercial client advance accounting, and statutory compliance.',
      department: 'Accounts & Finance',
      category: 'finance_accounting',
      priority: 'high',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Audited daily transaction ledger, verified receipt of ₹95,000 commercial advance, and scheduled tax deposits.',
      report_details: '1. Verified bank deposits and matched with quotation invoices.\n2. Audited petty cash expenditure statements submitted by front office.\n3. Verified compliance filing dates for TDS and GST.\n4. Prepared weekly cash flow executive report for Managing Director Manoj P M.',
      materials_used: 'Tally ERP, Banking reconciliation statements, Tax registers',
      obstacles_remarks: 'All clear. All statutory and compliance records on schedule.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 13. Accounts Staff - Accountant
    {
      userName: 'Bindhu Jose',
      title: 'Petty Cash Voucher Verification, GST Invoicing & Ledger Entries',
      description: 'Vendor payment voucher audits, GST invoice generation, and expense categorization.',
      department: 'Accounts & Finance',
      category: 'accounting_compliance',
      priority: 'medium',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 7.5,
      progress_percent: 100,
      report_summary: 'Audited 22 petty cash receipts, entered raw material vendor bills, and issued 4 client tax invoices.',
      report_details: '1. Verified physical fuel and site purchase receipts against supervisor authorizations.\n2. Posted accounts payable journal entries in ERP accounting module.\n3. Reconciled bank contra vouchers.\n4. Forwarded verified ledger files to Accounts Manager Rebeesh K S.',
      materials_used: 'Tax invoices, Payment vouchers, Ledger sheets',
      obstacles_remarks: 'None. All vouchers matched with supporting purchase bills.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    },

    // 14. Office Administration Manager
    {
      userName: 'Sajitha Manoj',
      title: 'Front Office Operations, Staff Attendance Log & Vendor Visitor Verification',
      description: 'Office administrative oversight, staff biometric attendance tracking, and vendor register.',
      department: 'Accounts & Finance',
      category: 'office_admin',
      priority: 'medium',
      shift: 'Day Shift (9:00 AM - 6:00 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Audited 72 staff biometric check-in records, supervised facility housekeeping, and maintained visitor log.',
      report_details: '1. Verified daily staff attendance exceptions and late logins.\n2. Managed front office visitor protocol (9 vendor representatives, 3 client meetings).\n3. Inspected office administrative inventory and replenished stationery stock.\n4. Supervised housekeeping staff (Binu & Sunil) for floor hygiene standards.',
      materials_used: 'Biometric time clocks, Office visitor registers, Inventory logs',
      obstacles_remarks: 'All administrative workflows running smoothly. Zero client complaints.',
      report_status: 'completed_full',
      current_reporting_stage: 'forwarded_to_md'
    },

    // 15. Facility & Housekeeping
    {
      userName: 'Binu Ajith',
      title: 'Facility Deep Cleaning, Office Sanitation & Factory Restroom Maintenance',
      description: 'Comprehensive sanitization of corporate office, design studio, and factory rest zones.',
      department: 'Facility & Maintenance',
      category: 'facility_maintenance',
      priority: 'medium',
      shift: 'Day Shift (8:30 AM - 5:30 PM)',
      hours_spent: 8.0,
      progress_percent: 100,
      report_summary: 'Completed morning and afternoon sanitization cycles across all studio workstations and restrooms.',
      report_details: '1. Mopped and disinfected main lobby, conference room, and executive cabins.\n2. Emptied paper recycling and production trash bins.\n3. Sanitized restrooms and refilled soap dispensers.\n4. Cleaned exterior glass entrance doors with lint-free glass cleaners.',
      materials_used: 'Eco-friendly disinfectants, Microfiber mops, Glass cleaning agents',
      obstacles_remarks: 'Facility hygiene in top condition. Cleaning inventory restocked.',
      report_status: 'completed_full',
      current_reporting_stage: 'reviewed_by_supervisor'
    }
  ];

  for (const item of baselineReports) {
    const matchedUser = allUsers.find(u => (u.name || '').toLowerCase().includes(item.userName.toLowerCase()));
    if (matchedUser) {
      // Check if report already exists for this user today
      const alreadyReported = await new Promise(resolve => {
        db.get("SELECT id FROM employee_work_reports WHERE user_id = ? AND target_date = ?", [matchedUser.id, todayIST], (err, r) => resolve(r));
      });

      if (!alreadyReported) {
        const chain = resolveReportingChain(matchedUser);
        const supervisorId = chain.supervisor ? chain.supervisor.id : 25;
        const supervisorName = chain.supervisor ? chain.supervisor.name : 'Anish Kumar';

        await new Promise(resolve => {
          db.run(`
            INSERT INTO employee_work_reports (
              user_id, allocated_by_id, allocated_by_name, title, description,
              department, category, priority, target_date, shift, status,
              progress_percent, report_summary, report_details, hours_spent,
              materials_used, obstacles_remarks, report_status, current_reporting_stage,
              current_reviewer_id, current_reviewer_name, reporting_flow_data,
              report_submission_time
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
          `, [
            matchedUser.id,
            supervisorId,
            supervisorName,
            item.title,
            item.description,
            matchedUser.department || item.department,
            item.category,
            item.priority,
            todayIST,
            item.shift,
            'reported',
            item.progress_percent,
            item.report_summary,
            item.report_details,
            item.hours_spent,
            item.materials_used,
            item.obstacles_remarks,
            item.report_status,
            item.current_reporting_stage,
            supervisorId,
            supervisorName,
            JSON.stringify(chain)
          ], () => resolve());
        });
      }
    }
  }

  console.log('Successfully seeded company-wide operational reports.');
}

module.exports = {
  seedCompanyWideReports
};
