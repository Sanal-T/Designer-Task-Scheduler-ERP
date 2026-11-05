/**
 * Automated WhatsApp Reminder Background Service for Accounts Calendar
 * Automatically scans upcoming compliance deadlines, statutory taxes, and bills,
 * and delivers proper WhatsApp reminder messages directly to the configured phone number.
 */

const db = require('../database');
const whatsappService = require('./whatsappService');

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
  try {
    // 1. Fetch current settings
    const settings = await new Promise((resolve) => {
      db.get('SELECT * FROM accounts_calendar_settings WHERE id = 1', (err, row) => resolve(row));
    });

    if (!settings) return { success: false, reason: 'No settings found' };

    // If automated reminders disabled or no phone provided, skip
    if (!settings.auto_remind_whatsapp || !settings.developer_whatsapp) {
      return { success: false, reason: 'Automated WhatsApp reminders disabled or phone missing' };
    }

    const cleanPhone = whatsappService.cleanPhoneNumber(settings.developer_whatsapp);
    if (!cleanPhone) return { success: false, reason: 'Invalid phone number' };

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

      // 3. Check if already dispatched today for this event and milestone
      const alreadySent = await new Promise((resolve) => {
        db.get(
          `SELECT id FROM accounts_calendar_reminders_log 
           WHERE event_id = ? AND reminder_type = ? AND DATE(sent_at, 'localtime') = DATE('now', 'localtime')`,
          [ev.id, milestone.type],
          (err, row) => resolve(Boolean(row))
        );
      });

      if (alreadySent) continue;

      // 4. Format structured reminder message
      const message = whatsappService.formatAccountsEventWhatsAppMessage(ev, 'Accounts Manager', milestone);

      // 5. Deliver automated message directly to the provided phone number
      const deliveryResult = await whatsappService.sendAutomatedWhatsApp(cleanPhone, message, settings);

      const status = deliveryResult.automated ? 'delivered' : (deliveryResult.error ? 'failed' : 'logged');
      const responseText = deliveryResult.response || deliveryResult.error || deliveryResult.reason || '';

      // 6. Record audit log
      await new Promise((resolve) => {
        db.run(
          `INSERT INTO accounts_calendar_reminders_log (
            event_id, phone, recipient_name, reminder_type, message, status, gateway_response
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [ev.id, cleanPhone, 'Accounts Manager', milestone.type, message, status, responseText],
          () => resolve()
        );
      });

      // 7. Update event timestamp
      db.run('UPDATE accounts_calendar_events SET whatsapp_sent_at = CURRENT_TIMESTAMP WHERE id = ?', [ev.id]);

      sentCount++;
      dispatchedList.push({
        eventId: ev.id,
        title: ev.title,
        milestone: milestone.type,
        status,
        automated: deliveryResult.automated
      });

      // 8. Real-time WebSocket announcement
      if (io) {
        io.emit('accounts_reminder_sent', {
          event: ev,
          milestone: milestone.type,
          phone: cleanPhone,
          status,
          automated: deliveryResult.automated
        });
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

/**
 * Initializes the background scheduler
 */
function initAccountsReminderScheduler(io = null) {
  console.log('⏰ [AccountsReminderService] Initializing automated Accounts Calendar reminder scheduler...');

  // Catch-up check 15 seconds after server start
  setTimeout(() => {
    runAutomatedAccountsReminders(io).then(res => {
      console.log(`⏰ [AccountsReminderService] Startup check complete. Automated reminders sent: ${res.sentCount || 0}`);
    }).catch(e => {
      console.warn('⏰ [AccountsReminderService] Startup check warning:', e.message);
    });
  }, 15000);

  // Check every 15 minutes in the background
  setInterval(() => {
    runAutomatedAccountsReminders(io).catch(e => {
      console.warn('⏰ [AccountsReminderService] Interval check warning:', e.message);
    });
  }, 15 * 60 * 1000);
}

module.exports = {
  getISTDateString,
  runAutomatedAccountsReminders,
  initAccountsReminderScheduler
};
