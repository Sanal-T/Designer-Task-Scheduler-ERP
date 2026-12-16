/**
 * Automated WhatsApp Reminder Background Service for Accounts Calendar
 * Automatically scans upcoming compliance deadlines, statutory taxes, and bills,
 * and delivers proper WhatsApp reminder messages directly to the configured phone number.
 */

const db = require('../database');
const whatsappService = require('./whatsappService');
const remindersPaused = process.env.WHATSAPP_REMINDERS_PAUSED === '1';

function getISTDateString(d = new Date()) {
  try {
    const istStr = d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
    const istDate = new Date(istStr);
    const y = istDate.getFullYear();
    const m = String(istDate.getMonth() + 1).padStart(2, '0');
    const day = String(istDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  } catch (e) {
    return d.toISOString().split('T')[0];
  }
}

/**
 * Checks all pending accounts calendar events and sends automated WhatsApp reminders
 */
async function runAutomatedAccountsReminders(io = null) {
  if (remindersPaused) return { success: false, reason: 'WhatsApp reminders paused' };
  try {
    // 1. Fetch current settings
    const settings = await new Promise((resolve) => {
      db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (err, row) => resolve(row));
    });

    if (!settings) return { success: false, reason: 'No settings found' };

    // If automated reminders disabled or no phone provided, skip
    if (Number(settings.auto_remind_whatsapp) !== 1 || !settings.developer_whatsapp) {
      return { success: false, reason: 'Automated WhatsApp reminders disabled or phone missing' };
    }

    const cleanPhones = whatsappService.cleanPhoneNumbers(settings.developer_whatsapp);
    if (!cleanPhones.length) return { success: false, reason: 'No valid phone numbers found' };

    const todayStr = getISTDateString(new Date());
    const reminderDaysWindow = Number(settings.reminder_days_before) || 3;

    // 2. Fetch all pending events
    const events = await new Promise((resolve) => {
      db.all(
        `SELECT * FROM accounts_calendar_events 
         WHERE status = 'pending' 
         ORDER BY event_date ASC`,
        (err, rows) => resolve(rows || [])
      );
    });

    let sentCount = 0;
    const dispatchedList = [];

    for (const ev of events) {
      if (!ev.event_date) continue;

      const evDate = ev.event_date;
      const todayDateObj = new Date(todayStr);
      const evDateObj = new Date(evDate);
      const diffTime = evDateObj.getTime() - todayDateObj.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      let milestone = null;
      if (diffDays < 0) {
        milestone = { type: 'overdue', daysOverdue: Math.abs(diffDays), dateStr: evDate };
      } else if (diffDays === 0) {
        milestone = { type: 'due_today', dateStr: evDate };
      } else if (diffDays === 1) {
        milestone = { type: 'due_tomorrow', dateStr: evDate };
      } else if (diffDays <= (Number(ev.reminder_days) || reminderDaysWindow)) {
        milestone = { type: 'upcoming', daysLeft: diffDays, dateStr: evDate };
      }

      // If not within active reminder threshold, skip
      if (!milestone) continue;

      // 4. Format structured reminder message
      const message = whatsappService.formatAccountsEventWhatsAppMessage(ev, 'Accounts Manager', milestone);
      let eventDispatched = false;

      // 5. Deliver automated message to all configured phone numbers
      for (const phone of cleanPhones) {
        // Check if already dispatched today to this phone for this event and milestone
        const dateCheck = db.pool
          ? "(sent_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::date = ?::date"
          : "DATE(sent_at, '+5 hours', '+30 minutes') = ?";
        const alreadySent = await new Promise((resolve, reject) => {
          db.get(
            `SELECT id FROM accounts_calendar_reminders_log 
             WHERE event_id = ? AND reminder_type = ? AND phone = ? AND ${dateCheck} LIMIT 1`,
            [ev.id, milestone.type, phone, todayStr],
            (err, row) => err ? reject(err) : resolve(Boolean(row))
          );
        });

        if (alreadySent) continue;

        const deliveryResult = await whatsappService.sendAutomatedWhatsApp(phone, message, settings);

        const status = deliveryResult.automated ? 'delivered' : (deliveryResult.error ? 'failed' : 'logged');
        const responseText = deliveryResult.response || deliveryResult.error || deliveryResult.reason || '';

        // 6. Record audit log for this recipient
        await new Promise((resolve, reject) => {
          db.run(
            `INSERT INTO accounts_calendar_reminders_log (
              event_id, phone, recipient_name, reminder_type, message, status, gateway_response, sent_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [ev.id, phone, 'Accounts Manager', milestone.type, message, status, responseText],
            err => err ? reject(err) : resolve()
          );
        });

        sentCount++;
        eventDispatched = true;
        dispatchedList.push({
          eventId: ev.id,
          title: ev.title,
          phone,
          milestone: milestone.type,
          status,
          automated: deliveryResult.automated
        });

        // 8. Real-time WebSocket announcement per recipient
        if (io) {
          io.emit('accounts_reminder_sent', {
            event: ev,
            milestone: milestone.type,
            phone,
            status,
            automated: deliveryResult.automated
          });
        }
      }

      // 7. Update event timestamp if dispatched
      if (eventDispatched) {
        db.run('UPDATE accounts_calendar_events SET whatsapp_sent_at = CURRENT_TIMESTAMP WHERE id = ?', [ev.id]);
      }
    }

    // 9. Update last run timestamp
    db.run('UPDATE accounts_calendar_settings SET last_auto_reminder_run = CURRENT_TIMESTAMP WHERE id = 1');

    return {
      success: true,
      sentCount,
      dispatchedList,
      ranAt: new Date().toISOString()
    };
  } catch (err) {
    console.error('[AccountsReminderService] Error during automated run:', err.message);
    return { success: false, error: err.message };
  }
}

const calendarSyncService = require('./calendarSyncService');

/**
 * Initializes the background scheduler
 */
function initAccountsReminderScheduler(io = null) {
  console.log('⏰ [AccountsReminderService] Initializing automated Accounts Calendar reminder & Google Calendar sync scheduler...');

  // Catch-up check 15 seconds after server start
  setTimeout(() => {
    runAutomatedAccountsReminders(io).then(res => {
      console.log(`⏰ [AccountsReminderService] Startup check complete. Automated reminders sent: ${res.sentCount || 0}`);
    }).catch(e => {
      console.warn('⏰ [AccountsReminderService] Startup check warning:', e.message);
    });

    // Also run Google Calendar automated sync on startup
    calendarSyncService.runBackgroundCalendarSync(io).catch(e => {
      console.warn('📅 [AccountsReminderService] Google Calendar startup sync warning:', e.message);
    });
  }, 15000);

  // Check every 15 minutes in the background
  setInterval(() => {
    runAutomatedAccountsReminders(io).catch(e => {
      console.warn('⏰ [AccountsReminderService] Interval check warning:', e.message);
    });

    // Also sync Google Calendar periodically every 15 minutes
    calendarSyncService.runBackgroundCalendarSync(io).catch(e => {
      console.warn('📅 [AccountsReminderService] Google Calendar interval sync warning:', e.message);
    });
  }, 15 * 60 * 1000);
}

module.exports = {
  remindersPaused,
  getISTDateString,
  runAutomatedAccountsReminders,
  initAccountsReminderScheduler
};
