const db = require('../database');

/**
 * Returns 'YYYY-MM-DD' representing the date in Indian Standard Time (IST / UTC+5:30).
 */
function getISTDateString(date = new Date()) {
  const istString = date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  const istDate = new Date(istString);
  const year = istDate.getFullYear();
  const month = String(istDate.getMonth() + 1).padStart(2, '0');
  const day = String(istDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns exact 8:00:00 PM IST Date for a given IST date string 'YYYY-MM-DD'.
 * 8:00 PM IST (20:00:00 +05:30) is 14:30:00 UTC.
 */
function getIST8PMCutoff(dateStr) {
  return new Date(`${dateStr}T14:30:00.000Z`);
}

/**
 * Clamp a session's end time and calculate duration so it does not exceed 8:00 PM IST of its start day.
 * If the session started before 8:00 PM IST, and requestedEndTime > 8:00 PM IST cutoff,
 * it caps the end_time to 8:00 PM IST.
 */
function clampSessionTime(startTimeStr, requestedEndTime = new Date()) {
  const startD = new Date(startTimeStr);
  if (isNaN(startD.getTime())) {
    return {
      endTimeIso: (requestedEndTime instanceof Date ? requestedEndTime : new Date(requestedEndTime)).toISOString(),
      durationSeconds: 0,
      isAutoClamped: false
    };
  }

  const reqEndD = requestedEndTime instanceof Date ? requestedEndTime : new Date(requestedEndTime);
  const startMs = startD.getTime();
  const reqEndMs = reqEndD.getTime();

  const startDateStr = getISTDateString(startD);
  const cutoff8PM = getIST8PMCutoff(startDateStr);
  const cutoffMs = cutoff8PM.getTime();

  // If started before 8:00 PM IST and ended after 8:00 PM IST
  if (startMs < cutoffMs && reqEndMs > cutoffMs) {
    const durationSeconds = Math.max(0, Math.floor((cutoffMs - startMs) / 1000));
    return {
      endTimeIso: cutoff8PM.toISOString(),
      durationSeconds,
      isAutoClamped: true,
      cutoffIso: cutoff8PM.toISOString()
    };
  }

  // Normal session within hours or started after 8 PM
  const durationSeconds = Math.max(0, Math.floor((reqEndMs - startMs) / 1000));
  return {
    endTimeIso: reqEndD.toISOString(),
    durationSeconds,
    isAutoClamped: false
  };
}

/**
 * Broadcast updated task with its time logs to all connected WebSocket clients.
 */
function broadcastTaskUpdate(taskId, io) {
  if (!io) return;
  const cleanId = Number(taskId);
  if (!cleanId) return;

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
    if (err || !task) return;
    db.all(
      `SELECT l.*, u.name as user_name, u.role as user_role, u.specialization as user_specialization 
       FROM task_time_logs l 
       LEFT JOIN users u ON l.user_id = u.id 
       WHERE l.task_id = ? 
       ORDER BY l.id ASC`,
      [cleanId],
      (lErr, logs) => {
        task.time_logs = logs || [];
        io.emit('task_updated', task);
        console.log(`[AutoPause] Broadcasted task_updated for task #${cleanId} (${task.title})`);
      }
    );
  });
}

/**
 * Checks for tasks that have timer_status = 'running' but no open log in task_time_logs.
 */
function checkOrphanRunningTasks(io, callback) {
  const now = new Date();
  const nowMs = now.getTime();
  const todayISTStr = getISTDateString(now);

  db.all(
    `SELECT t.id, t.timer_status, t.updated_at, t.total_active_seconds 
     FROM tasks t 
     WHERE t.timer_status = 'running' 
       AND NOT EXISTS (SELECT 1 FROM task_time_logs l WHERE l.task_id = t.id AND l.end_time IS NULL)`,
    [],
    (err, orphans) => {
      if (err || !orphans || orphans.length === 0) {
        if (callback) callback(null);
        return;
      }

      orphans.forEach((task) => {
        const upD = task.updated_at ? new Date(task.updated_at) : null;
        if (!upD || isNaN(upD.getTime())) {
          db.run("UPDATE tasks SET timer_status = 'paused' WHERE id = ?", [task.id]);
          return;
        }

        const upDateStr = getISTDateString(upD);
        const cutoff8PM = getIST8PMCutoff(upDateStr);
        const cutoffMs = cutoff8PM.getTime();

        if (nowMs >= cutoffMs || upDateStr < todayISTStr) {
          db.run(
            "UPDATE tasks SET timer_status = 'paused', updated_at = ? WHERE id = ?",
            [cutoff8PM.toISOString(), task.id],
            () => broadcastTaskUpdate(task.id, io)
          );
        }
      });

      if (callback) callback(null);
    }
  );
}

/**
 * Scans the database and auto-pauses any active tasks/sessions that have crossed 8:00 PM IST.
 * This runs continuously on a background interval (e.g. every 30s) and immediately on server boot.
 */
function autoPauseRunningTasks(io, callback) {
  const now = new Date();
  const nowMs = now.getTime();
  const todayISTStr = getISTDateString(now);

  // 1. Find all unclosed logs in task_time_logs
  const sqlLogs = `
    SELECT l.id as log_id, l.task_id, l.user_id as log_user_id, l.start_time, l.notes, l.activity_type,
           t.id as t_id, t.title, t.timer_status, t.total_active_seconds, t.status as task_status
    FROM task_time_logs l
    JOIN tasks t ON l.task_id = t.id
    WHERE l.end_time IS NULL
  `;

  db.all(sqlLogs, [], (err, openLogs) => {
    if (err) {
      console.error('[AutoPause] Error querying open logs:', err.message);
      if (callback) callback(err);
      return;
    }

    const tasksToUpdate = [];

    (openLogs || []).forEach((log) => {
      if (!log.start_time) return;
      const startD = new Date(log.start_time);
      if (isNaN(startD.getTime())) return;

      const startDateStr = getISTDateString(startD);
      const cutoff8PM = getIST8PMCutoff(startDateStr);
      const cutoffMs = cutoff8PM.getTime();
      const startMs = startD.getTime();

      // Case 1: Started before 8:00 PM IST, and current time is at or after 8:00 PM IST of that day
      if (startMs < cutoffMs && nowMs >= cutoffMs) {
        const durationSec = Math.max(0, Math.floor((cutoffMs - startMs) / 1000));
        tasksToUpdate.push({
          logId: log.log_id,
          taskId: log.task_id,
          endTime: cutoff8PM.toISOString(),
          durationSeconds: durationSec,
          existingNotes: log.notes,
          existingTotal: Number(log.total_active_seconds || 0),
          tag: '[Auto-paused at 8:00 PM]'
        });
      }
      // Case 2: Started after 8:00 PM IST on a PREVIOUS day (forgotten overtime from yesterday/weekend)
      else if (startMs >= cutoffMs && startDateStr < todayISTStr) {
        // Cap at 3 hours max overtime
        const maxDuration = 3 * 3600;
        const durationSec = Math.min(maxDuration, Math.max(0, Math.floor((nowMs - startMs) / 1000)));
        const cappedEnd = new Date(startMs + durationSec * 1000).toISOString();
        tasksToUpdate.push({
          logId: log.log_id,
          taskId: log.task_id,
          endTime: cappedEnd,
          durationSeconds: durationSec,
          existingNotes: log.notes,
          existingTotal: Number(log.total_active_seconds || 0),
          tag: '[Auto-paused overtime]'
        });
      }
    });

    if (tasksToUpdate.length === 0) {
      // Still check for orphan tasks where timer_status = 'running' but no open log
      checkOrphanRunningTasks(io, callback);
      return;
    }

    console.log(`[AutoPause] Found ${tasksToUpdate.length} running session(s) to auto-pause at 8:00 PM.`);

    let completedCount = 0;
    tasksToUpdate.forEach((item) => {
      const finalNotes = (item.existingNotes ? item.existingNotes.trim() + ' ' : '') + item.tag;
      const newTotalSeconds = item.existingTotal + item.durationSeconds;

      // Close open time log
      db.run(
        `UPDATE task_time_logs 
         SET end_time = ?, duration_seconds = ?, notes = ? 
         WHERE id = ?`,
        [item.endTime, item.durationSeconds, finalNotes, item.logId],
        (logUpErr) => {
          if (logUpErr) console.error(`[AutoPause] Error updating log ${item.logId}:`, logUpErr.message);

          // Update task status to paused and set total_active_seconds from logs
          db.get("SELECT COALESCE(SUM(duration_seconds), 0) AS total FROM task_time_logs WHERE task_id = ?", [item.taskId], (sumErr, sumRow) => {
            const calculatedTotal = sumRow ? Number(sumRow.total) : (Number(item.existingTotal || 0) + Number(item.durationSeconds || 0));
            db.run(
              `UPDATE tasks 
               SET timer_status = 'paused', 
                   total_active_seconds = earlier_seconds + ?,
                   updated_at = ? 
               WHERE id = ?`,
              [calculatedTotal, item.endTime, item.taskId],
              (taskUpErr) => {
                if (taskUpErr) console.error(`[AutoPause] Error updating task ${item.taskId}:`, taskUpErr.message);

                // Broadcast update
                broadcastTaskUpdate(item.taskId, io);

                completedCount++;
                if (completedCount === tasksToUpdate.length) {
                  checkOrphanRunningTasks(io, callback);
                }
              }
            );
          });
        }
      );
    });
  });
}

/**
 * Initializes the background scheduler.
 * Runs check immediately on boot (to catch any sessions left open while server was powered off)
 * and every 30 seconds thereafter.
 */
function initAutoPauseScheduler(io) {
  console.log('[AutoPause] Initializing 8:00 PM IST auto-pause scheduler...');
  // Run immediately on boot to catch any overnight / startup leftovers
  autoPauseRunningTasks(io, (err) => {
    if (err) {
      console.error('[AutoPause] Startup check error:', err.message);
    } else {
      console.log('[AutoPause] Startup catch-up check complete.');
    }
  });

  // Run every 30 seconds
  const intervalId = setInterval(() => {
    autoPauseRunningTasks(io);
  }, 30000);

  return intervalId;
}

module.exports = {
  getISTDateString,
  getIST8PMCutoff,
  clampSessionTime,
  autoPauseRunningTasks,
  initAutoPauseScheduler
};
