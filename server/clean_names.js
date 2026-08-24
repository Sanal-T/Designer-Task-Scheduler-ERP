const db = require('./database');

db.serialize(() => {
  db.all("SELECT id, name FROM users", [], (err, rows) => {
    if (err) return console.error('Error fetching users:', err);
    
    rows.forEach(u => {
      const cleanName = u.name.replace(/\s*\([^)]*\)/g, '').trim();
      if (cleanName !== u.name) {
        db.run("UPDATE users SET name = ? WHERE id = ?", [cleanName, u.id], (uErr) => {
          if (uErr) console.error(`Failed to update user ${u.id}:`, uErr);
          else console.log(`Updated user ${u.id}: "${u.name}" -> "${cleanName}"`);
        });
      }
    });
  });

  db.all("SELECT id, user_name FROM tasks", [], (err, rows) => {
    if (err) return console.error('Error fetching tasks:', err);

    rows.forEach(t => {
      if (t.user_name) {
        const cleanName = t.user_name.replace(/\s*\([^)]*\)/g, '').trim();
        if (cleanName !== t.user_name) {
          db.run("UPDATE tasks SET user_name = ? WHERE id = ?", [cleanName, t.id], (tErr) => {
            if (tErr) console.error(`Failed to update task ${t.id}:`, tErr);
            else console.log(`Updated task ${t.id}: "${t.user_name}" -> "${cleanName}"`);
          });
        }
      }
    });
  });
});
