/**
 * Comprehensive Time & Indian Standard Time (IST - Asia/Kolkata) Utility Engine
 * Formats timestamps, work sessions, multiple pauses, and durations with zero timezone drift.
 */

// Parse UTC ISO strings safely without local timezone skew
export const parseUtcDate = (dateStr) => {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;
  if (typeof dateStr === 'string') {
    let s = dateStr.trim();
    if (!s.endsWith('Z') && !s.includes('+')) {
      s = s.replace(' ', 'T') + 'Z';
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

// Returns current calendar date in Indian Standard Time (YYYY-MM-DD)
export const getIndianDateString = (d = new Date()) => {
  try {
    const validDate = d instanceof Date ? d : (parseUtcDate(d) || new Date());
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(validDate);
    
    const year = parts.find(p => p.type === 'year')?.value;
    const month = parts.find(p => p.type === 'month')?.value;
    const day = parts.find(p => p.type === 'day')?.value;
    return `${year}-${month}-${day}`;
  } catch (err) {
    const dt = d instanceof Date ? d : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
};

// Formats timestamp into Indian Standard Time 12-hour format with AM/PM (e.g. "9:03:31 AM")
export const formatIndianTime = (dateStr, includeSeconds = true) => {
  if (!dateStr) return 'N/A';
  const d = parseUtcDate(dateStr);
  if (!d || isNaN(d.getTime())) return 'N/A';

  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      second: includeSeconds ? '2-digit' : undefined,
      hour12: true
    }).format(d);
    
    // Normalize casing (e.g. "9:03:31 am" -> "9:03:31 AM")
    return formatted.replace(/am/i, 'AM').replace(/pm/i, 'PM');
  } catch (err) {
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return includeSeconds ? `${hours}:${minutes}:${seconds} ${ampm}` : `${hours}:${minutes} ${ampm}`;
  }
};

// Accurately formats deadline string (e.g. "2026-10-30T18:00") into 12-hour format (e.g. "6:00 PM") with ZERO timezone skew
export const formatDeadlineTime = (deadlineStr, includeDateIfDifferent = false) => {
  if (!deadlineStr) return '';
  try {
    const raw = String(deadlineStr).trim();
    if (!raw) return '';

    // If it's a date-time ISO string like YYYY-MM-DDTHH:mm or YYYY-MM-DD HH:mm
    if (raw.includes('T') || raw.includes(' ')) {
      const separator = raw.includes('T') ? 'T' : ' ';
      const [datePart, timePart] = raw.split(separator);
      if (timePart) {
        const [hStr, mStr] = timePart.split(':');
        let hours = parseInt(hStr, 10);
        const minutes = mStr ? mStr.substring(0, 2) : '00';
        if (!isNaN(hours)) {
          const ampm = hours >= 12 ? 'PM' : 'AM';
          hours = hours % 12 || 12;
          const timeFormatted = `${hours}:${minutes} ${ampm}`;
          
          if (includeDateIfDifferent && datePart) {
            const today = getIndianDateString();
            if (datePart !== today) {
              return `${formatIndianReportDate(datePart)}, ${timeFormatted}`;
            }
          }
          return timeFormatted;
        }
      }
    }

    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      let hours = d.getHours();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${mins} ${ampm}`;
    }
    return raw;
  } catch (err) {
    return deadlineStr;
  }
};

// Formats calendar date for reports (e.g. "29-Sept-2026" or "21-Sept-2026")
export const formatIndianReportDate = (dateStr) => {
  if (!dateStr) {
    return formatIndianReportDate(getIndianDateString());
  }
  try {
    let d = parseUtcDate(dateStr);
    if (!d || isNaN(d.getTime())) {
      const parts = String(dateStr).split('-');
      if (parts.length === 3) {
        d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      }
    }
    if (!d || isNaN(d.getTime())) return dateStr;

    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch (e) {
    return dateStr;
  }
};

// Formats duration into hours, minutes, seconds (e.g. "0h 00m 08s", "0h 12m 30s", "1h 12m 30s")
export const formatDurationExact = (sec = 0) => {
  const numSec = Number(sec);
  if (!Number.isFinite(numSec) || isNaN(numSec) || numSec <= 0) return '0h 00m 00s';
  const safeSec = Math.floor(numSec);
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
};

// Formats duration into hours, minutes, and seconds format
export const formatDurationBrief = (sec = 0) => {
  return formatDurationExact(sec);
};

// Formats hours in decimal (e.g. "2.5h")
export const formatHoursDecimal = (sec = 0) => {
  if (!sec || sec <= 0) return '0.0h';
  const hrs = sec / 3600;
  return `${hrs.toFixed(1)}h`;
};

// Extract all work session intervals and pause intervals for a task on a given date (or all dates)
export const getTaskDetailedSessions = (task, targetDateStr = null) => {
  if (!task) return [];
  const logs = Array.isArray(task.time_logs)
    ? task.time_logs
    : (typeof task.time_logs === 'string' ? (() => { try { return JSON.parse(task.time_logs); } catch (e) { return []; } })() : []);

  if (logs.length === 0) return [];

  return logs
    .filter(log => {
      if (!log || !log.start_time) return false;
      if (!targetDateStr || targetDateStr === 'all') return true;
      const logD = parseUtcDate(log.start_time);
      if (!logD || isNaN(logD.getTime())) return false;
      return getIndianDateString(logD) === targetDateStr;
    })
    .map((log, index) => {
      const isLive = !log.end_time && task.timer_status === 'running' && (log.user_id ? Number(log.user_id) === Number(task.user_id) : true);
      let duration = Number(log.duration_seconds) || 0;
      if (isLive) {
        const startMs = parseUtcDate(log.start_time)?.getTime() || Date.now();
        duration = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      }
      return {
        sessionNumber: index + 1,
        id: log.id,
        taskId: task.id,
        userId: log.user_id !== undefined && log.user_id !== null ? log.user_id : task.user_id,
        userName: log.user_name || task.user_name || 'Designer',
        taskTitle: task.title,
        startTime: log.start_time,
        endTime: log.end_time,
        durationSeconds: duration,
        isLive,
        activityType: log.activity_type || 'Design Work',
        notes: log.notes || ''
      };
    });
};

// Resolves effective deadline Date object for any task (returns null if deadline is not specified)
export const getEffectiveDeadline = (task) => {
  if (!task) return null;
  if (task.deadline_at) {
    const raw = String(task.deadline_at).trim();
    if (raw) {
      const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
      if (!isNaN(d.getTime())) return d;
    }
  }
  return null;
};

// Formats deadline information with professional countdown notification (e.g. "2 hours left", "1 hour left", "Overdue by 15 mins")
export const getTaskDeadlineInfo = (task) => {
  const deadlineDate = getEffectiveDeadline(task);
  if (!deadlineDate) return null;

  const now = new Date();
  const diffMs = deadlineDate.getTime() - now.getTime();
  const isCompleted = task.status === 'completed';

  const isToday = deadlineDate.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = deadlineDate.toDateString() === tomorrow.toDateString();

  let hours12 = deadlineDate.getHours();
  const ampm = hours12 >= 12 ? 'PM' : 'AM';
  hours12 = hours12 % 12 || 12;
  const minsStr = String(deadlineDate.getMinutes()).padStart(2, '0');
  const timeFormatted = `${hours12}:${minsStr} ${ampm}`;

  let datePrefix = '';
  if (isToday) {
    datePrefix = 'Today';
  } else if (isTomorrow) {
    datePrefix = 'Tomorrow';
  } else {
    datePrefix = formatIndianReportDate(deadlineDate);
  }
  const formattedDeadline = `${datePrefix} at ${timeFormatted}`;

  if (isCompleted) {
    return {
      deadlineDate,
      formattedDeadline,
      timeFormatted,
      datePrefix,
      isCompleted: true,
      isOverdue: false,
      countdownText: 'Delivered',
      urgency: 'completed',
      diffMs
    };
  }

  const isOverdue = diffMs < 0;
  const absDiffMs = Math.abs(diffMs);
  const totalMins = Math.floor(absDiffMs / (60 * 1000));
  const hours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;
  const days = Math.floor(hours / 24);

  let countdownText = '';
  let urgency = 'normal'; // 'normal' | 'notice' | 'warning' | 'critical' | 'overdue'

  if (isOverdue) {
    urgency = 'overdue';
    if (days >= 1) {
      countdownText = `Overdue by ${days}d ${hours % 24}h`;
    } else if (hours >= 1) {
      countdownText = remMins > 0 ? `Overdue by ${hours}h ${remMins}m` : `Overdue by ${hours} hour${hours > 1 ? 's' : ''}`;
    } else {
      countdownText = `Overdue by ${Math.max(1, remMins)} min${remMins === 1 ? '' : 's'}`;
    }
  } else {
    if (days >= 1) {
      urgency = 'normal';
      countdownText = `${days} day${days > 1 ? 's' : ''} left`;
    } else if (hours >= 2) {
      urgency = hours <= 2 ? 'warning' : 'notice';
      countdownText = remMins > 0 ? `${hours}h ${remMins}m left` : `${hours} hours left`;
    } else if (hours === 1) {
      urgency = 'warning';
      countdownText = remMins > 0 ? `1h ${remMins}m left` : '1 hour left';
    } else {
      urgency = 'critical';
      countdownText = remMins > 0 ? `${remMins} min${remMins > 1 ? 's' : ''} left` : 'Due right now';
    }
  }

  return {
    deadlineDate,
    formattedDeadline,
    timeFormatted,
    datePrefix,
    isCompleted: false,
    isOverdue,
    hoursLeft: Math.floor(diffMs / 3600000),
    minsLeft: totalMins,
    countdownText,
    urgency,
    diffMs
  };
};

/**
 * Merges an array of [startMs, endMs] intervals into disjoint, non-overlapping intervals
 * and returns the total active seconds.
 */
export const mergeTimeIntervals = (intervals = []) => {
  if (!Array.isArray(intervals) || intervals.length === 0) return 0;

  // Filter valid intervals
  const valid = intervals.filter(
    (item) => Array.isArray(item) && !isNaN(item[0]) && !isNaN(item[1]) && item[1] > item[0]
  );
  if (valid.length === 0) return 0;

  // Sort by startMs ascending, then endMs descending
  valid.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged = [];
  for (let i = 0; i < valid.length; i++) {
    const [start, end] = valid[i];
    if (merged.length === 0) {
      merged.push([start, end]);
    } else {
      const prev = merged[merged.length - 1];
      if (start <= prev[1]) {
        // Overlapping or contiguous intervals: merge!
        prev[1] = Math.max(prev[1], end);
      } else {
        merged.push([start, end]);
      }
    }
  }

  const totalMs = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
  return Math.max(0, Math.floor(totalMs / 1000));
};

/**
 * Returns all tasks that are assigned to this user OR that this user has worked on / logged time on,
 * even if the task was subsequently transferred to another colleague.
 */
export const getUserAssociatedTasks = (tasks = [], userId) => {
  if (!Array.isArray(tasks) || userId === undefined || userId === null) return [];
  const uId = Number(userId);
  return tasks.filter((t) => {
    if (!t) return false;
    if (Number(t.user_id) === uId) return true;
    let logs = [];
    if (Array.isArray(t.time_logs)) {
      logs = t.time_logs;
    } else if (typeof t.time_logs === 'string') {
      try { logs = JSON.parse(t.time_logs); } catch (e) { logs = []; }
    }
    if (logs.some((l) => l && Number(l.user_id) === uId)) return true;
    return false;
  });
};

/**
 * Calculates effective running delta in seconds for an active timer,
 * capped at 8:00 PM IST of the day it started to avoid overnight inflation.
 */
export const getEffectiveRunningDelta = (startDateOrStr, currentMs = Date.now()) => {
  if (!startDateOrStr) return 0;
  const startD = typeof startDateOrStr === 'string' ? parseUtcDate(startDateOrStr) : startDateOrStr;
  if (!startD || isNaN(startD.getTime())) return 0;
  const startMs = startD.getTime();
  const istDateStr = getIndianDateString(startD);
  const cutoff8PMMs = new Date(`${istDateStr}T14:30:00.000Z`).getTime();

  // If started before 8:00 PM IST, cap running end time to 8:00 PM IST of that day
  const effectiveEndMs = (startMs < cutoff8PMMs) ? Math.min(currentMs, cutoff8PMMs) : currentMs;
  return Math.max(0, Math.floor((effectiveEndMs - startMs) / 1000));
};

/**
 * Calculates active seconds logged by a specific designer on a task.
 * Excludes time logged by previous or subsequent colleagues if the task was transferred.
 */
export const getTaskActiveSecondsForUser = (task, userId, targetDateStr = null) => {
  if (!task || userId === undefined || userId === null) return 0;
  const uId = Number(userId);

  let logs = [];
  if (Array.isArray(task.time_logs)) {
    logs = task.time_logs;
  } else if (typeof task.time_logs === 'string') {
    try { logs = JSON.parse(task.time_logs); } catch (e) { logs = []; }
  }

  if (logs.length > 0) {
    let total = 0;
    logs.forEach((log) => {
      if (!log || !log.start_time) return;
      const logUserId = log.user_id !== undefined && log.user_id !== null 
        ? Number(log.user_id) 
        : (task.delegated_by_id ? null : Number(task.user_id));
      if (logUserId !== uId) return;

      if (targetDateStr && targetDateStr !== 'all') {
        const logD = parseUtcDate(log.start_time);
        if (!logD || isNaN(logD.getTime()) || getIndianDateString(logD) !== targetDateStr) return;
      }

      let dur = Number(log.duration_seconds) || 0;
      if (!log.end_time && task.timer_status === 'running' && Number(task.user_id) === uId) {
        dur = getEffectiveRunningDelta(log.start_time);
      }
      total += Number(dur) || 0;
    });
    return total;
  }

  // Fallback if no granular logs: only credit if currently assigned to uId and not transferred from someone else
  if (Number(task.user_id) === uId) {
    if (targetDateStr && targetDateStr !== 'all') {
      const taskD = task.task_date || (task.created_at ? task.created_at.split(' ')[0].split('T')[0] : null);
      if (taskD !== targetDateStr) return 0;
    }
    let total = Number(task.total_active_seconds) || 0;
    if (task.timer_status === 'running' && task.updated_at) {
      total += getEffectiveRunningDelta(task.updated_at);
    }
    return total;
  }

  return 0;
};

/**
 * Calculates deduplicated active seconds for a designer across multiple tasks.
 * Prevents 2x / duplicate summation when an employee runs or resumes multiple tasks concurrently.
 * Accurately isolates work time to the specific user if options.userId is provided,
 * preventing transferred task work from incorrectly crediting the new assignee.
 * 
 * @param {Array} tasks - Array of tasks for the designer
 * @param {Object} options - { startDate, endDate, date, targetDate, userId } (YYYY-MM-DD)
 * @returns {number} Deduplicated active seconds
 */
export const getPersonDeduplicatedActiveSeconds = (tasks = [], options = {}) => {
  if (!Array.isArray(tasks) || tasks.length === 0) return 0;

  const targetStartDate = options.startDate || options.date || options.targetDate || null;
  const targetEndDate = options.endDate || options.date || options.targetDate || null;
  const targetUserId = options.userId !== undefined && options.userId !== null ? Number(options.userId) : null;

  let rangeStartMs = null;
  let rangeEndMs = null;

  if (targetStartDate) {
    const parts = String(targetStartDate).split('-');
    if (parts.length === 3) {
      rangeStartMs = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 0, 0, 0, 0).getTime();
    }
  }

  if (targetEndDate) {
    const parts = String(targetEndDate).split('-');
    if (parts.length === 3) {
      rangeEndMs = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 23, 59, 59, 999).getTime();
    }
  }

  const rawIntervals = [];

  tasks.forEach((task) => {
    if (!task) return;

    let logs = [];
    if (Array.isArray(task.time_logs)) {
      logs = task.time_logs;
    } else if (typeof task.time_logs === 'string') {
      try { logs = JSON.parse(task.time_logs); } catch (e) { logs = []; }
    }

    if (logs.length > 0) {
      let hasLiveLog = false;
      logs.forEach((log) => {
        if (!log || !log.start_time) return;

        // If targetUserId is specified, only include sessions worked by targetUserId
        if (targetUserId !== null) {
          const logUid = log.user_id !== undefined && log.user_id !== null
            ? Number(log.user_id)
            : (task.delegated_by_id ? null : Number(task.user_id));
          if (logUid !== targetUserId) return;
        }

        // Skip Lunch Break from productivity calculation (meetings, workshop, site visit & design tasks remain included)
        const isLunch = (
          (log.activity_type && log.activity_type.toLowerCase().includes('lunch')) ||
          (task.title && task.title.toLowerCase().includes('lunch'))
        );
        if (isLunch) return;

        const startD = parseUtcDate(log.start_time);
        if (!startD || isNaN(startD.getTime())) return;
        const startMs = startD.getTime();

        let endMs;
        if (log.end_time) {
          const endD = parseUtcDate(log.end_time);
          endMs = (endD && !isNaN(endD.getTime())) ? endD.getTime() : (startMs + (log.duration_seconds || 0) * 1000);
        } else if (task.timer_status === 'running' && (targetUserId === null || Number(task.user_id) === targetUserId)) {
          hasLiveLog = true;
          endMs = Date.now();
        } else {
          endMs = startMs + (log.duration_seconds || 0) * 1000;
        }

        if (endMs > startMs) {
          rawIntervals.push([startMs, endMs]);
        }
      });

      if (task.timer_status === 'running' && !hasLiveLog && (targetUserId === null || Number(task.user_id) === targetUserId)) {
        const isLunchTask = task.title && task.title.toLowerCase().includes('lunch');
        if (!isLunchTask) {
          let liveStart = task.updated_at ? parseUtcDate(task.updated_at)?.getTime() : null;
          if (!liveStart && task.first_started_at) {
            liveStart = parseUtcDate(task.first_started_at)?.getTime();
          }
          if (liveStart && Date.now() > liveStart) {
            rawIntervals.push([liveStart, Date.now()]);
          }
        }
      }
    } else {
      // Fallback for tasks with total_active_seconds but no granular logs
      if (targetUserId !== null && Number(task.user_id) !== targetUserId) return;
      const isLunchTask = task.title && task.title.toLowerCase().includes('lunch');
      if (isLunchTask) return;

      let totalSec = task.total_active_seconds || 0;
      if (task.timer_status === 'running' && task.updated_at && (targetUserId === null || Number(task.user_id) === targetUserId)) {
        const upD = parseUtcDate(task.updated_at);
        if (upD && !isNaN(upD.getTime())) {
          totalSec += Math.max(0, Math.floor((Date.now() - upD.getTime()) / 1000));
        }
      }

      if (totalSec > 0) {
        let startMs = null;
        if (task.first_started_at) {
          const fsD = parseUtcDate(task.first_started_at);
          if (fsD && !isNaN(fsD.getTime())) startMs = fsD.getTime();
        }
        if (!startMs && task.task_date) {
          const parts = String(task.task_date).split('-');
          if (parts.length === 3) {
            startMs = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 9, 0, 0, 0).getTime();
          }
        }
        if (startMs) {
          rawIntervals.push([startMs, startMs + totalSec * 1000]);
        }
      }
    }
  });

  // Clip intervals if date range boundaries exist
  let intervalsToMerge = rawIntervals;
  if (rangeStartMs !== null || rangeEndMs !== null) {
    intervalsToMerge = [];
    rawIntervals.forEach(([s, e]) => {
      const clippedS = rangeStartMs !== null ? Math.max(s, rangeStartMs) : s;
      const clippedE = rangeEndMs !== null ? Math.min(e, rangeEndMs) : e;
      if (clippedE > clippedS) {
        intervalsToMerge.push([clippedS, clippedE]);
      }
    });
  }

  return mergeTimeIntervals(intervalsToMerge);
};

/**
 * Checks whether an activity or task title is a non-task activity (Workshop, Lunchbreak, Site visit, Client meeting, Boss meeting, Tea break, etc.)
 * These cannot be taken as tasks, are not client deliverables, and must never be included in task lists or counts.
 */
export const isBreakActivity = (activityType = '', title = '') => {
  const str = `${activityType || ''} ${title || ''}`.toLowerCase().trim();
  return (
    str.includes('lunch') ||
    str.includes('lunchbreak') ||
    str.includes('tea break') ||
    str.includes('coffee break') ||
    str.includes('meal break') ||
    str.includes('rest break') ||
    str === 'break' ||
    str.startsWith('break ') ||
    str.endsWith(' break') ||
    str.includes('workshop') ||
    str.includes('site visit') ||
    str.includes('client meeting') ||
    str.includes('boss meeting') ||
    str.includes('meeting with boss')
  );
};

export const isBreakTask = (taskOrTitle) => {
  if (!taskOrTitle) return false;
  if (typeof taskOrTitle === 'string') {
    return isBreakActivity('', taskOrTitle);
  }
  const title = taskOrTitle.title || taskOrTitle.taskTitle || taskOrTitle.task_title || '';
  const act = taskOrTitle.activity_type || taskOrTitle.activityType || '';
  return isBreakActivity(act, title);
};

// Format calendar date strings (e.g. YYYY-MM-DD or ISO timestamps) to dd/mm/yyyy
export const formatDateDDMMYYYY = (value) => {
  if (!value) return '';
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    const d = String(value.getDate()).padStart(2, '0');
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const y = value.getFullYear();
    return `${d}/${m}/${y}`;
  }
  const s = String(value).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return s;
};
