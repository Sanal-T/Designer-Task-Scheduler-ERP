const db = require('../database');

// Helper to get formatted task with user details and all time logs
function getTaskWithUser(taskId, callback) {
  const cleanId = Number(taskId) || parseInt(taskId, 10);
  if (!cleanId || isNaN(cleanId)) {
    return callback(new Error('Invalid task ID'), null);
  }

  const query = `
    SELECT t.*, 
           u.name as user_name, u.specialization as user_specialization,
           mgr.name as assigned_by_name, mgr.specialization as assigned_by_role,
           del.name as delegated_by_name, del.specialization as delegated_by_role
    FROM tasks t 
    LEFT JOIN users u ON t.user_id = u.id 
    LEFT JOIN users mgr ON t.assigned_by_id = mgr.id
    LEFT JOIN users del ON t.delegated_by_id = del.id
    WHERE t.id = ?
  `;
  db.get(query, [cleanId], (err, task) => {
    if (err || !task) {
      // Direct fallback to tasks table if joined query missed or errored
      return db.get("SELECT * FROM tasks WHERE id = ?", [cleanId], (dErr, dTask) => {
        if (dErr || !dTask) {
          return callback(err || dErr || new Error('Task not found'), null);
        }
        dTask.user_name = dTask.user_name || 'Designer';
        dTask.time_logs = [];
        return callback(null, dTask);
      });
    }

    db.all(
      `SELECT l.*, u.name as user_name, u.role as user_role, u.specialization as user_specialization 
       FROM task_time_logs l 
       LEFT JOIN users u ON l.user_id = u.id 
       WHERE l.task_id = ? 
       ORDER BY l.id ASC`,
      [cleanId],
      (lErr, logs) => {
        task.time_logs = logs || [];
        callback(null, task);
      }
    );
  });
}

module.exports = getTaskWithUser;
