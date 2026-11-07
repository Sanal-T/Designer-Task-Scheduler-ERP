const https = require('https');
const http = require('http');
const db = require('../database');

/**
 * Fetch calendar feed text via HTTP/HTTPS with redirect support
 */
function fetchRemoteUrl(rawUrl, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    let url = (rawUrl || '').trim();
    if (!url) return reject(new Error('Empty calendar URL provided'));
    if (url.startsWith('webcal://')) {
      url = 'https://' + url.substring(9);
    }

    try {
      const parsedUrl = new URL(url);
      const lib = parsedUrl.protocol === 'https:' ? https : http;
      lib.get(url, { headers: { 'User-Agent': 'InterExt-ERP-Calendar-Sync/1.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
          return resolve(fetchRemoteUrl(res.headers.location, maxRedirects - 1));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Remote server responded with HTTP status ${res.statusCode}`));
        }
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(data));
      }).on('error', (err) => reject(err));
    } catch (e) {
      reject(e);
    }
  });
}

function parseDateStr(str) {
  if (!str) return null;
  const clean = str.replace(/[-:]/g, '').trim();
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Convert UTC timestamp (e.g. 20261104T020000Z) to IST date & time string
 */
function parseICalDateTime(rawVal) {
  if (!rawVal) return { event_date: '', due_time: '17:00' };
  const val = rawVal.trim();

  // If format is YYYYMMDD
  if (/^\d{8}$/.test(val)) {
    const y = val.substring(0, 4);
    const m = val.substring(4, 6);
    const d = val.substring(6, 8);
    return { event_date: `${y}-${m}-${d}`, due_time: '17:00' };
  }

  // If format is YYYYMMDDTHHMMSS or YYYYMMDDTHHMMSSZ
  const match = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?/);
  if (match) {
    const [_, y, m, d, hh, mm, ss, isUtc] = match;
    if (isUtc) {
      const utcDate = new Date(Date.UTC(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10), parseInt(hh, 10), parseInt(mm, 10), parseInt(ss, 10)));
      const istTime = new Date(utcDate.getTime() + (5.5 * 60 * 60 * 1000));
      const iy = istTime.getUTCFullYear();
      const im = String(istTime.getUTCMonth() + 1).padStart(2, '0');
      const id = String(istTime.getUTCDate()).padStart(2, '0');
      const ih = String(istTime.getUTCHours()).padStart(2, '0');
      const imin = String(istTime.getUTCMinutes()).padStart(2, '0');
      return { event_date: `${iy}-${im}-${id}`, due_time: `${ih}:${imin}` };
    } else {
      return { event_date: `${y}-${m}-${d}`, due_time: `${hh}:${mm}` };
    }
  }

  if (val.length >= 8) {
    const y = val.substring(0, 4);
    const m = val.substring(4, 6);
    const d = val.substring(6, 8);
    return { event_date: `${y}-${m}-${d}`, due_time: '17:00' };
  }

  return { event_date: '', due_time: '17:00' };
}

/**
 * Smart auto-categorizer for compliance, statutory, and billing
 */
function categorizeEvent(title, description = '') {
  const combined = (title + ' ' + description).toLowerCase();
  let category = 'general_task';
  let is_critical = 0;
  let fine_risk = '';

  if (combined.includes('gst') || combined.includes('tds') || combined.includes('tax') || 
      combined.includes('pf') || combined.includes('esi') || combined.includes('provident') || 
      combined.includes('roc') || combined.includes('challan') || combined.includes('canara') ||
      combined.includes('stock statement')) {
    category = combined.includes('stock statement') ? 'audit_filing' : 'statutory_tax';
    is_critical = 1;
    fine_risk = 'Statutory / Banking compliance deadline. Late fees, penalties, or facility review applicable.';
  } else if (combined.includes('bill') || combined.includes('invoice') || combined.includes('kseb') || 
             combined.includes('rent') || combined.includes('electricity') || combined.includes('vendor') ||
             combined.includes('payment') || combined.includes('credit') || combined.includes('emi') ||
             combined.includes('loan') || combined.includes('chitty') || combined.includes('chits')) {
    category = 'bill_payment';
    if (combined.includes('urgent') || combined.includes('fine') || combined.includes('disconnection') || combined.includes('kseb')) {
      is_critical = 1;
      fine_risk = 'Disconnection notice or late payment surcharge applicable.';
    }
  } else if (combined.includes('audit') || combined.includes('return') || combined.includes('filing')) {
    category = 'audit_filing';
    is_critical = 1;
  }

  // Detect amounts e.g. Rs 5000, ₹50,000, 25000 INR, 15 Lakhs
  let amount = 0;
  const amtMatch = description.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{2})?)/i) || 
                   title.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{2})?)/i) ||
                   title.match(/[-:\s]([0-9,]+)\/-(?:\s|$)/);
  if (amtMatch) {
    amount = parseFloat(amtMatch[1].replace(/,/g, '')) || 0;
  }

  return { category, is_critical, fine_risk, amount };
}

/**
 * Robust RFC 5545 iCal (.ics) Event Parser with RRULE Recurrence Expansion
 */
function parseICalContent(text) {
  if (!text || typeof text !== 'string') return [];
  const events = [];
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const rawEvents = [];
  let cur = null;

  for (let rawLine of lines) {
    const line = rawLine.trim();
    if (line === 'BEGIN:VEVENT' || line === 'BEGIN:VTODO') {
      cur = {
        title: '',
        description: '',
        raw_dtstart: '',
        due_time: '17:00',
        amount: 0,
        fine_risk: '',
        is_critical: 0,
        event_category: 'general_task',
        google_event_id: '',
        rrule: ''
      };
    } else if (line === 'END:VEVENT' || line === 'END:VTODO') {
      if (cur && cur.title && cur.raw_dtstart) {
        rawEvents.push(cur);
      }
      cur = null;
    } else if (cur) {
      if (line.startsWith('SUMMARY:')) {
        cur.title = line.substring(8).trim().replace(/\\,/g, ',').replace(/\\;/g, ';');
      } else if (line.startsWith('DESCRIPTION:')) {
        cur.description = line.substring(12).trim().replace(/\\n/g, '\n').replace(/\\,/g, ',');
      } else if (line.startsWith('UID:')) {
        cur.google_event_id = line.substring(4).trim();
      } else if (line.startsWith('DTSTART') || line.startsWith('DUE')) {
        const val = line.split(':')[1];
        cur.raw_dtstart = val;
        const dt = parseICalDateTime(val);
        cur.due_time = dt.due_time;
      } else if (line.startsWith('RRULE:')) {
        cur.rrule = line.substring(6).trim();
      }
    }
  }

  // Expansion window: 2025-01-01 to 2027-12-31
  const WINDOW_START = new Date(2025, 0, 1);
  const WINDOW_END = new Date(2027, 11, 31);

  for (const raw of rawEvents) {
    const dtParsed = parseICalDateTime(raw.raw_dtstart);
    const startD = parseDateStr(dtParsed.event_date);
    if (!startD) continue;

    const { category, is_critical, fine_risk, amount } = categorizeEvent(raw.title, raw.description);

    // Non-recurring event
    if (!raw.rrule) {
      events.push({
        title: raw.title,
        description: raw.description,
        event_category: category,
        event_date: dtParsed.event_date,
        due_time: raw.due_time || '17:00',
        amount: amount || raw.amount || 0,
        fine_risk: fine_risk || raw.fine_risk,
        is_critical: is_critical || raw.is_critical,
        google_event_id: raw.google_event_id
      });
      continue;
    }

    // Recurring Event: parse RRULE
    const rruleParts = {};
    raw.rrule.split(';').forEach(p => {
      const [k, v] = p.split('=');
      if (k && v) rruleParts[k.toUpperCase()] = v;
    });

    const untilDate = rruleParts.UNTIL ? parseDateStr(rruleParts.UNTIL) : null;
    const freq = rruleParts.FREQ;

    if (freq === 'MONTHLY') {
      const byMonthDay = rruleParts.BYMONTHDAY ? parseInt(rruleParts.BYMONTHDAY, 10) : startD.getDate();
      const interval = rruleParts.INTERVAL ? parseInt(rruleParts.INTERVAL, 10) : 1;

      // Iterate through each year and month in the expansion window
      for (let y = WINDOW_START.getFullYear(); y <= WINDOW_END.getFullYear(); y++) {
        for (let m = 0; m < 12; m++) {
          // Adjust for months with fewer days (e.g. Feb 30 -> 28/29)
          const daysInMonth = new Date(y, m + 1, 0).getDate();
          const actualDay = Math.min(byMonthDay, daysInMonth);
          const instDate = new Date(y, m, actualDay);

          if (instDate >= startD && (!untilDate || instDate <= untilDate)) {
            const monthDiff = (y - startD.getFullYear()) * 12 + (m - startD.getMonth());
            if (monthDiff >= 0 && monthDiff % interval === 0) {
              const dateStr = formatDate(instDate);
              events.push({
                title: raw.title,
                description: raw.description,
                event_category: category,
                event_date: dateStr,
                due_time: raw.due_time || '17:00',
                amount: amount || raw.amount || 0,
                fine_risk: fine_risk || raw.fine_risk,
                is_critical: is_critical || raw.is_critical,
                google_event_id: `${raw.google_event_id}_${dateStr}`
              });
            }
          }
        }
      }
    } else if (freq === 'DAILY' && rruleParts.INTERVAL) {
      const interval = parseInt(rruleParts.INTERVAL, 10);
      let curD = new Date(startD);
      while (curD <= WINDOW_END) {
        if (curD >= WINDOW_START && (!untilDate || curD <= untilDate)) {
          const dateStr = formatDate(curD);
          events.push({
            title: raw.title,
            description: raw.description,
            event_category: category,
            event_date: dateStr,
            due_time: raw.due_time || '17:00',
            amount: amount || raw.amount || 0,
            fine_risk: fine_risk || raw.fine_risk,
            is_critical: is_critical || raw.is_critical,
            google_event_id: `${raw.google_event_id}_${dateStr}`
          });
        }
        curD.setDate(curD.getDate() + interval);
      }
    } else if (freq === 'WEEKLY') {
      const interval = rruleParts.INTERVAL ? parseInt(rruleParts.INTERVAL, 10) : 1;
      let curD = new Date(startD);
      while (curD <= WINDOW_END) {
        if (curD >= WINDOW_START && (!untilDate || curD <= untilDate)) {
          const dateStr = formatDate(curD);
          events.push({
            title: raw.title,
            description: raw.description,
            event_category: category,
            event_date: dateStr,
            due_time: raw.due_time || '17:00',
            amount: amount || raw.amount || 0,
            fine_risk: fine_risk || raw.fine_risk,
            is_critical: is_critical || raw.is_critical,
            google_event_id: `${raw.google_event_id}_${dateStr}`
          });
        }
        curD.setDate(curD.getDate() + (7 * interval));
      }
    } else if (freq === 'YEARLY') {
      for (let y = WINDOW_START.getFullYear(); y <= WINDOW_END.getFullYear(); y++) {
        const instDate = new Date(y, startD.getMonth(), startD.getDate());
        if (instDate >= startD && (!untilDate || instDate <= untilDate)) {
          const dateStr = formatDate(instDate);
          events.push({
            title: raw.title,
            description: raw.description,
            event_category: category,
            event_date: dateStr,
            due_time: raw.due_time || '17:00',
            amount: amount || raw.amount || 0,
            fine_risk: fine_risk || raw.fine_risk,
            is_critical: is_critical || raw.is_critical,
            google_event_id: `${raw.google_event_id}_${dateStr}`
          });
        }
      }
    } else {
      // Fallback: push base instance
      events.push({
        title: raw.title,
        description: raw.description,
        event_category: category,
        event_date: dtParsed.event_date,
        due_time: raw.due_time || '17:00',
        amount: amount || raw.amount || 0,
        fine_risk: fine_risk || raw.fine_risk,
        is_critical: is_critical || raw.is_critical,
        google_event_id: raw.google_event_id
      });
    }
  }

  return events;
}

/**
 * Sync parsed events into database
 */
async function syncEventsIntoDatabase(parsedEvents, sourceName = 'Google Calendar Sync') {
  if (!parsedEvents || parsedEvents.length === 0) return 0;
  let inserted = 0;

  for (const ev of parsedEvents) {
    const exists = await new Promise((r) => {
      if (ev.google_event_id) {
        db.get('SELECT id FROM accounts_calendar_events WHERE google_event_id = ?', [ev.google_event_id], (e, row) => r(row));
      } else {
        db.get('SELECT id FROM accounts_calendar_events WHERE title = ? AND event_date = ?', [ev.title, ev.event_date], (e, row) => r(row));
      }
    });

    if (!exists) {
      await new Promise((resolve) => {
        db.run(`
          INSERT INTO accounts_calendar_events (
            title, description, event_category, event_date, due_time, amount,
            fine_risk, is_critical, status, recurrence, reminder_days,
            google_event_id, created_by_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'none', 1, ?, ?)
        `, [
          ev.title,
          ev.description || '',
          ev.event_category || 'general_task',
          ev.event_date,
          ev.due_time || '17:00',
          ev.amount || 0,
          ev.fine_risk || '',
          ev.is_critical || 0,
          ev.google_event_id || '',
          sourceName
        ], () => {
          inserted++;
          resolve();
        });
      });
    }
  }

  return inserted;
}

/**
 * Fetch remote Google Calendar URL and sync into database
 */
async function fetchAndSyncCalendar(calendarUrl, io = null) {
  const targetUrl = (calendarUrl || '').trim();
  if (!targetUrl) return { error: 'No calendar URL provided' };

  if (!targetUrl.includes('.ics') && (targetUrl.includes('google.com') || targetUrl.includes('webcal://'))) {
    db.run('UPDATE accounts_calendar_settings SET google_calendar_url = ?, last_synced_at = CURRENT_TIMESTAMP WHERE id = 1', [targetUrl]);
    if (io) io.emit('accounts_calendar_updated', { action: 'settings_updated', google_calendar_url: targetUrl });
    return {
      message: 'Google Calendar link saved. Ensure it is a valid .ics secret address for automated event parsing.',
      synced_url: targetUrl,
      events_imported: 0
    };
  }

  const rawFeed = await fetchRemoteUrl(targetUrl);
  if (!rawFeed || !rawFeed.includes('BEGIN:VCALENDAR')) {
    return {
      message: 'URL reached but did not return valid iCal data. Verify the secret .ics link.',
      synced_url: targetUrl,
      events_imported: 0
    };
  }

  const parsedEvents = parseICalContent(rawFeed);
  const inserted = await syncEventsIntoDatabase(parsedEvents, 'Google Calendar Sync');

  db.run('UPDATE accounts_calendar_settings SET google_calendar_url = ?, last_synced_at = CURRENT_TIMESTAMP WHERE id = 1', [targetUrl]);

  if (io) {
    io.emit('accounts_calendar_updated', {
      action: 'synced',
      imported_count: inserted,
      total_in_feed: parsedEvents.length
    });
  }

  return {
    success: true,
    message: inserted > 0
      ? `Successfully synced ${inserted} new events (${parsedEvents.length} total across schedule)`
      : `Calendar is up to date! All ${parsedEvents.length} events are synchronized with Google Calendar.`,
    events_imported: inserted,
    total_in_feed: parsedEvents.length,
    synced_url: targetUrl
  };
}

/**
 * Automated background sync triggered by scheduler
 */
async function runBackgroundCalendarSync(io = null) {
  try {
    const settings = await new Promise((resolve) => {
      db.get('SELECT google_calendar_url FROM accounts_calendar_settings WHERE id = 1', (err, row) => resolve(row));
    });

    const url = settings?.google_calendar_url?.trim();
    if (!url || !url.includes('.ics')) {
      return { skipped: true, reason: 'No .ics link configured in accounts_calendar_settings' };
    }

    const res = await fetchAndSyncCalendar(url, io);
    console.log(`📅 [CalendarSyncService] Auto-sync complete: ${res.events_imported || 0} new events added.`);
    return res;
  } catch (err) {
    console.warn(`📅 [CalendarSyncService] Auto-sync warning:`, err.message);
    return { error: err.message };
  }
}

module.exports = {
  fetchRemoteUrl,
  parseICalContent,
  syncEventsIntoDatabase,
  fetchAndSyncCalendar,
  runBackgroundCalendarSync
};
