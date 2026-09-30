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

// Formats duration into hours, minutes, seconds (e.g. "1h 12m 30s" or "58m 1s")
export const formatDurationExact = (sec = 0) => {
  if (!sec || sec <= 0) return '00m 00s';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
};

// Formats duration into spreadsheet brief format (e.g. "1:12", "0:30", "2:15" matching Image 2)
export const formatDurationBrief = (sec = 0) => {
  if (!sec || sec <= 0) return '0:00';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  return `${hrs}:${String(mins).padStart(2, '0')}`;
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
      if (!log.start_time) return false;
      if (!targetDateStr) return true;
      const logD = parseUtcDate(log.start_time);
      if (!logD || isNaN(logD.getTime())) return false;
      return getIndianDateString(logD) === targetDateStr;
    })
    .map((log, index) => {
      const isLive = !log.end_time && task.timer_status === 'running';
      let duration = log.duration_seconds || 0;
      if (isLive) {
        const startMs = parseUtcDate(log.start_time)?.getTime() || Date.now();
        duration = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      }
      return {
        sessionNumber: index + 1,
        id: log.id,
        taskId: task.id,
        userId: task.user_id,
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
