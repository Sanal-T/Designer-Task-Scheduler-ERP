const db = require('./database');

const dropdownSeeds = {
  department: [
    { value: 'Exterior', bg_color: '#fef08a', color: '#854d0e', sort_order: 1 },
    { value: 'Interior', bg_color: '#bae6fd', color: '#0369a1', sort_order: 2 },
    { value: 'Signage', bg_color: '#bbf7d0', color: '#15803d', sort_order: 3 },
    { value: 'Interior, exterior and signage', bg_color: '#e5e7eb', color: '#374151', sort_order: 4 }
  ],
  priority: [
    { value: 'High', bg_color: '#fee2e2', color: '#b91c1c', sort_order: 1 },
    { value: 'Normal', bg_color: '#fef3c7', color: '#b45309', sort_order: 2 },
    { value: 'Low', bg_color: '#f3f4f6', color: '#4b5563', sort_order: 3 }
  ],
  reference: [
    { value: 'Anish Kumar M K', bg_color: '#f3f4f6', color: '#374151', sort_order: 1 },
    { value: 'BS IS', bg_color: '#f3f4f6', color: '#374151', sort_order: 2 },
    { value: 'Direct Enquiry', bg_color: '#f3f4f6', color: '#374151', sort_order: 3 },
    { value: 'Interext - Existing Client', bg_color: '#bbf7d0', color: '#15803d', sort_order: 4 },
    { value: 'James (Jimmy)', bg_color: '#f3f4f6', color: '#374151', sort_order: 5 },
    { value: 'Manoj P M', bg_color: '#fef08a', color: '#854d0e', sort_order: 6 },
    { value: 'Manu Mahesh', bg_color: '#bae6fd', color: '#0369a1', sort_order: 7 },
    { value: 'Marketing', bg_color: '#f3f4f6', color: '#374151', sort_order: 8 },
    { value: 'Pratheesh K S', bg_color: '#e9d5ff', color: '#6b21a8', sort_order: 9 },
    { value: 'Recce BS IS', bg_color: '#f3f4f6', color: '#374151', sort_order: 10 },
    { value: 'SM', bg_color: '#f3f4f6', color: '#374151', sort_order: 11 },
    { value: 'Walk In Client', bg_color: '#f3f4f6', color: '#374151', sort_order: 12 },
    { value: 'Leads', bg_color: '#f3f4f6', color: '#374151', sort_order: 13 },
    { value: 'Interext', bg_color: '#f3f4f6', color: '#374151', sort_order: 14 }
  ],
  status: [
    { value: 'Details Pending', bg_color: '#991b1b', color: '#ffffff', sort_order: 1 },
    { value: 'Completed', bg_color: '#15803d', color: '#ffffff', sort_order: 2 },
    { value: 'Cutting', bg_color: '#0284c7', color: '#ffffff', sort_order: 3 },
    { value: 'Design Approval Pending', bg_color: '#ea580c', color: '#ffffff', sort_order: 4 },
    { value: 'Design Pending', bg_color: '#b91c1c', color: '#ffffff', sort_order: 5 },
    { value: 'Designing', bg_color: '#e9d5ff', color: '#6b21a8', sort_order: 6 },
    { value: 'Dropped', bg_color: '#581c87', color: '#ffffff', sort_order: 7 },
    { value: 'Hold', bg_color: '#374151', color: '#ffffff', sort_order: 8 },
    { value: 'Printing', bg_color: '#bbf7d0', color: '#166534', sort_order: 9 },
    { value: 'Production', bg_color: '#bbf7d0', color: '#166534', sort_order: 10 },
    { value: 'Quote Approval Pending', bg_color: '#ea580c', color: '#ffffff', sort_order: 11 },
    { value: 'Quote Pending', bg_color: '#b91c1c', color: '#ffffff', sort_order: 12 },
    { value: 'Re designing', bg_color: '#e5e7eb', color: '#374151', sort_order: 13 },
    { value: 'Sample diy cutting completed', bg_color: '#e5e7eb', color: '#374151', sort_order: 14 },
    { value: 'Work Confirmed', bg_color: '#15803d', color: '#ffffff', sort_order: 15 },
    { value: 'Measurement Pending', bg_color: '#fed7aa', color: '#9a3412', sort_order: 16 },
    { value: 'Site Visit', bg_color: '#ffedd5', color: '#c2410c', sort_order: 17 },
    { value: 'Discussion', bg_color: '#e5e7eb', color: '#374151', sort_order: 18 },
    { value: 'Enquiry', bg_color: '#e5e7eb', color: '#374151', sort_order: 19 },
    { value: 'Interior Work', bg_color: '#0f766e', color: '#ffffff', sort_order: 20 },
    { value: 'Proposal', bg_color: '#78350f', color: '#ffffff', sort_order: 21 },
    { value: 'Work in progress', bg_color: '#facc15', color: '#713f12', sort_order: 22 },
    { value: 'presentation', bg_color: '#e5e7eb', color: '#374151', sort_order: 23 },
    { value: 'Proposal Approval pending', bg_color: '#451a03', color: '#ffffff', sort_order: 24 },
    { value: 'ERECTION PENDING', bg_color: '#e5e7eb', color: '#374151', sort_order: 25 }
  ]
};

function seed() {
  db.serialize(() => {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO enquiry_dropdown_configs (category, value, color, bg_color, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);

    let total = 0;
    for (const [category, items] of Object.entries(dropdownSeeds)) {
      items.forEach((item) => {
        stmt.run(category, item.value, item.color, item.bg_color, item.sort_order);
        total++;
      });
    }

    stmt.finalize(() => {
      console.log(`Seeded ${total} authentic Google Sheets dropdown options successfully.`);
    });
  });
}

seed();
