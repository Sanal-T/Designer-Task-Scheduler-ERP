/**
 * WhatsApp & System Dispatch Service for INTER EXT WORKFLOW ERP
 * Handles formatted trip notifications, phone sanitization, direct WhatsApp links,
 * and automated webhook / API delivery.
 */

const https = require('https');
const http = require('http');
const localWhatsAppService = require('./localWhatsAppService');

/**
 * Sanitizes phone numbers for WhatsApp API (defaults to Indian +91 if 10 digits)
 */
function cleanPhoneNumber(rawPhone) {
  if (!rawPhone) return '';
  // If multiple numbers separated by comma, slash or space, take first
  const first = String(rawPhone).split(/[,/|]/)[0].trim();
  const digits = first.replace(/\D/g, '');

  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.startsWith('91')) return digits;
  return digits;
}

/**
 * Sanitizes multiple phone numbers for WhatsApp API.
 * Accepts comma/semicolon/newline/slash separated strings, or arrays of strings.
 * Returns an array of unique clean phone numbers (e.g. ['919848893422', '917510893422']).
 */
function cleanPhoneNumbers(rawInput) {
  if (!rawInput) return [];
  const items = Array.isArray(rawInput) ? rawInput : String(rawInput).split(/[,;\n/|]+/);
  const result = [];
  const seen = new Set();
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const digits = trimmed.replace(/\D/g, '');
    let clean = '';
    if (digits.length === 10) clean = `91${digits}`;
    else if (digits.length === 11 && digits.startsWith('0')) clean = `91${digits.slice(1)}`;
    else if (digits.length >= 11 && digits.startsWith('91')) clean = digits;
    else if (digits.length >= 10) clean = digits;

    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

/**
 * Formats a professional, structured WhatsApp dispatch template
 */
function formatTripWhatsAppMessage(trip) {
  const tripNo = trip.allocation_no || `TRIP-${trip.id || Date.now()}`;
  const driverName = trip.driver_name || 'Driver';
  const vehicle = `${trip.vehicle_name || 'Company Vehicle'} [${trip.vehicle_reg_no || 'N/A'}]`;
  const clientPurpose = trip.client_name 
    ? `${trip.purpose || 'Material Transport'} (${trip.client_name})`
    : (trip.purpose || 'Material Logistics');
  const pickup = trip.pickup_location || 'Inter Ext Pvt. Ltd. Office, Thodupuzha';
  const drop = trip.drop_location || trip.client_name || 'Client Site';
  const tripDate = trip.trip_date || 'Today';
  const startTime = trip.start_time || 'Immediate / As Scheduled';
  const expectedReturn = trip.expected_return || 'Same Day';
  const dispatchedBy = trip.allocated_by_name || 'Ajeesh Vijayan';
  const supervisedBy = trip.supervised_by_name || '';

  let msg = `🚚 *NEW TRIP SCHEDULED*\n\n`;
  msg += `Hello *${driverName}*, a new company trip has been allocated to you.\n\n`;
  msg += `🏢 *Client / Purpose:* ${clientPurpose}\n`;
  msg += `🚗 *Vehicle:* ${vehicle}\n`;
  msg += `📍 *Starting Point:* ${pickup}\n`;
  msg += `🏁 *Destination:* ${drop}\n`;
  msg += `📅 *Date:* ${tripDate}\n`;
  msg += `⏰ *Reporting Time:* ${startTime}\n`;
  msg += `⏳ *Expected Return:* ${expectedReturn}\n`;
  if (trip.notes && trip.notes.trim()) {
    msg += `📝 *Notes:* ${trip.notes.trim()}\n`;
  }
  msg += `👤 *Dispatched By:* ${dispatchedBy}\n`;
  if (supervisedBy && supervisedBy.trim()) {
    msg += `👔 *Under the Supervision of:* ${supervisedBy.trim()}\n`;
  }
  msg += `\n_Please check vehicle documents and confirm your dispatch in the system._`;

  return msg;
}

/**
 * Generates direct WhatsApp click-to-chat links (works on Mobile WhatsApp & Web)
 */
function generateWhatsAppUrl(phone, message) {
  const cleanPhone = cleanPhoneNumber(phone);
  const encodedText = encodeURIComponent(message);
  return {
    cleanPhone,
    apiUrl: cleanPhone ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}` : '',
    shortUrl: cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodedText}` : ''
  };
}

/**
 * Attempts automated delivery if an external WhatsApp gateway/webhook is configured.
 * Supports CallMeBot (instant free automated API), Meta Cloud API, UltraMsg, GreenAPI, and custom Webhooks.
 */
async function sendAutomatedWhatsApp(cleanPhone, message, options = {}) {
  const targetPhone = cleanPhoneNumber(cleanPhone);
  if (!targetPhone) {
    return { automated: false, reason: 'No valid phone number provided' };
  }

  // 1. PRIORITY 1: NATIVE LOCAL WHATSAPP GATEWAY (Baileys Linked Device)
  // If the server's local WhatsApp device is connected via QR, deliver directly
  const localStatus = localWhatsAppService.getLocalWhatsAppStatus();
  if (localStatus.connected) {
    const localResult = await localWhatsAppService.sendLocalWhatsAppMessage(targetPhone, message);
    // An unconfirmed message may already have arrived. Avoid a duplicate via another provider.
    if (localResult.automated || localResult.status === 'unconfirmed') {
      return localResult;
    }
    // If local send failed, fall through to other options
    console.warn('[WhatsAppService] Local WhatsApp dispatch failed, attempting secondary fallbacks:', localResult.error);
  }

  // Options can override or fall back to process.env
  const provider = (options.provider || options.whatsapp_provider || 'auto').toLowerCase();
  const apiKey = (options.apiKey || options.whatsapp_api_key || process.env.WHATSAPP_API_KEY || '').trim();
  const customGatewayUrl = (options.gatewayUrl || options.whatsapp_gateway_url || process.env.WHATSAPP_API_URL || '').trim();

  // 1. CALLMEBOT DISPATCH (Free automated WhatsApp notification to personal/developer phone)
  if ((provider === 'callmebot' || (apiKey && !customGatewayUrl)) && apiKey) {
    try {
      const encodedMsg = encodeURIComponent(message);
      const callmebotUrl = `https://api.callmebot.com/whatsapp.php?phone=${targetPhone}&text=${encodedMsg}&apikey=${encodeURIComponent(apiKey)}`;

      return await new Promise((resolve) => {
        const req = https.get(callmebotUrl, { timeout: 12000 }, (res) => {
          let body = '';
          res.on('data', chunk => body += chunk);
          res.on('end', () => {
            const isInvalidKey = body.toLowerCase().includes('apikey is invalid');
            if (res.statusCode >= 200 && res.statusCode < 300 && !isInvalidKey) {
              resolve({
                automated: true,
                status: 'delivered',
                provider: 'callmebot',
                phone: targetPhone,
                response: body
              });
            } else {
              resolve({
                automated: false,
                status: 'error',
                provider: 'callmebot',
                statusCode: res.statusCode,
                error: isInvalidKey 
                  ? 'CallMeBot APIKey is invalid. Message CallMeBot (+34 644 44 48 48) on WhatsApp to obtain your key.' 
                  : (body || `HTTP status ${res.statusCode}`)
              });
            }
          });
        });
        req.on('error', (e) => resolve({ automated: false, error: e.message, provider: 'callmebot' }));
        req.on('timeout', () => {
          req.destroy();
          resolve({ automated: false, error: 'CallMeBot request timeout', provider: 'callmebot' });
        });
      });
    } catch (cmErr) {
      return { automated: false, error: cmErr.message, provider: 'callmebot' };
    }
  }

  // 2. CUSTOM WEBHOOK / GATEWAY DISPATCH (UltraMsg / GreenAPI / Meta Cloud / Custom API)
  if (customGatewayUrl) {
    try {
      const urlObj = new URL(customGatewayUrl);
      const postData = JSON.stringify({
        phone: targetPhone,
        to: targetPhone,
        message,
        text: message
      });

      const reqOptions = {
        hostname: urlObj.hostname,
        port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          ...(apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {})
        },
        timeout: 10000
      };

      const client = urlObj.protocol === 'https:' ? https : http;

      return await new Promise((resolve) => {
        const req = client.request(reqOptions, (res) => {
          let responseBody = '';
          res.on('data', chunk => responseBody += chunk);
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ automated: true, status: 'delivered', provider: 'webhook', phone: targetPhone, response: responseBody });
            } else {
              resolve({ automated: false, status: 'error', provider: 'webhook', statusCode: res.statusCode, response: responseBody });
            }
          });
        });

        req.on('error', (e) => resolve({ automated: false, error: e.message, provider: 'webhook' }));
        req.on('timeout', () => {
          req.destroy();
          resolve({ automated: false, error: 'Request timeout', provider: 'webhook' });
        });

        req.write(postData);
        req.end();
      });
    } catch (err) {
      return { automated: false, error: err.message, provider: 'webhook' };
    }
  }

  return {
    automated: false,
    reason: 'No automated WhatsApp gateway configured. Configure your CallMeBot API Key or Webhook Gateway URL in Accounts Calendar Settings to enable direct automated dispatch.',
    phone: targetPhone
  };
}

/**
 * Main dispatcher: formats WhatsApp message, emits real-time WebSocket events,
 * and logs to database.
 */
async function dispatchTripNotification({ trip, db, io, req }) {
  if (!trip) return null;

  const message = formatTripWhatsAppMessage(trip);
  const { cleanPhone, apiUrl, shortUrl } = generateWhatsAppUrl(trip.driver_phone, message);

  // 1. Resolve Driver User ID if available
  let driverUserId = null;
  if (trip.driver_id && db) {
    try {
      const driverRow = await new Promise((res) => {
        db.get('SELECT user_id, phone FROM sourcing_drivers WHERE id = ?', [trip.driver_id], (err, row) => res(row));
      });
      if (driverRow && driverRow.user_id) {
        driverUserId = driverRow.user_id;
      }
    } catch (e) {
      console.warn('Could not resolve driver user_id:', e.message);
    }
  }

  // Fallback: match by name from users table
  if (!driverUserId && trip.driver_name && db) {
    try {
      const userRow = await new Promise((res) => {
        db.get('SELECT id FROM users WHERE name = ? OR name LIKE ?', [trip.driver_name, `%${trip.driver_name}%`], (err, row) => res(row));
      });
      if (userRow && userRow.id) {
        driverUserId = userRow.id;
      }
    } catch (e) {}
  }

  // 2. Automated WhatsApp Gateway Delivery (if configured)
  const autoResult = await sendAutomatedWhatsApp(cleanPhone, message);

  // 3. Persist system notification into sourcing_trip_notifications
  if (db && trip.id) {
    try {
      db.run(`
        INSERT INTO sourcing_trip_notifications (
          allocation_id, driver_id, user_id, channel, recipient, title, message, whatsapp_url, status
        ) VALUES (?, ?, ?, 'system', ?, ?, ?, ?, ?)
      `, [
        trip.id,
        trip.driver_id || null,
        driverUserId || null,
        trip.driver_name || 'Driver',
        `New Trip Scheduled: ${trip.vehicle_reg_no}`,
        `Destination: ${trip.drop_location || trip.client_name || 'Site'} on ${trip.trip_date}`,
        apiUrl,
        'sent'
      ]);

      if (apiUrl) {
        db.run(`
          INSERT INTO sourcing_trip_notifications (
            allocation_id, driver_id, user_id, channel, recipient, title, message, whatsapp_url, status
          ) VALUES (?, ?, ?, 'whatsapp', ?, ?, ?, ?, ?)
        `, [
          trip.id,
          trip.driver_id || null,
          driverUserId || null,
          cleanPhone || trip.driver_phone || 'Driver Phone',
          `WhatsApp Dispatch: ${trip.allocation_no}`,
          message,
          apiUrl,
          autoResult.automated ? 'delivered' : 'ready'
        ]);

        db.run(`
          UPDATE sourcing_driver_allocations 
          SET whatsapp_status = ?, whatsapp_sent_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `, [autoResult.automated ? 'sent_api' : 'ready_link', trip.id]);
      }
    } catch (dbErr) {
      console.warn('Error recording sourcing_trip_notifications:', dbErr.message);
    }
  }

  // 4. WebSocket Broadcast
  const liveIo = io || (req && req.app && req.app.get('io'));
  const payload = {
    ...trip,
    driver_user_id: driverUserId,
    whatsapp_url: apiUrl,
    whatsapp_short_url: shortUrl,
    whatsapp_message: message,
    clean_driver_phone: cleanPhone,
    automated_delivery: autoResult
  };

  if (liveIo) {
    try {
      // Global broadcast for dashboards & sourcing view
      liveIo.emit('trip_scheduled', payload);

      // Targeted personal room broadcast for the driver
      if (driverUserId) {
        liveIo.to(`designer_${driverUserId}`).emit('trip_scheduled_personal', payload);
      }
    } catch (wsErr) {
      console.warn('Socket broadcast error in dispatchTripNotification:', wsErr.message);
    }
  }

  return payload;
}


/**
 * Formats a high-priority WhatsApp notification for Accounts & Compliance events
 */
function formatAccountsEventDetails(event) {
  const title = event.title || 'Accounts Deadline / Event';
  const category = (event.event_category || 'General').toUpperCase().replace(/_/g, ' ');
  const date = event.event_date || 'Upcoming';
  const time = event.due_time;
  const amount = Number(event.amount) > 0 ? `₹ ${Number(event.amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : null;
  const fineRisk = event.fine_risk;
  const status = (event.status || 'pending').toUpperCase();
  const settled = ['PAID', 'COMPLETED'].includes(status);
  const active = status === 'PENDING';

  let msg = `📌 *Event / Task:* ${title}\n`;
  if (event.description?.trim()) msg += `📝 *Details:*\n${event.description.trim()}\n\n`;
  msg += `🏷️ *Category:* ${category}\n`;
  msg += `📅 *Due Date:* ${date}\n`;
  if (time) msg += `⏰ *Cutoff Time:* ${time}\n`;
  msg += `💰 *${settled ? 'Recorded Amount' : 'Amount Due'}:* ${amount || 'Not recorded'}\n`;
  if (event.recurrence && event.recurrence !== 'none') msg += `🔁 *Recurrence:* ${event.recurrence}\n`;
  if (fineRisk && active) msg += `🚨 *Fines / Penalty Risk:* ${fineRisk}\n`;
  msg += `📊 *Status:* ${status}\n`;
  if (settled) {
    if (event.paid_at) msg += `✅ *Settled At:* ${event.paid_at}\n`;
    if (event.paid_ref) msg += `🧾 *Payment Reference:* ${event.paid_ref}\n`;
  }
  return msg.trimEnd();
}

function formatAccountsEventWhatsAppMessage(event, recipientName = 'Developer', milestone = null) {
  const active = (event.status || 'pending').toUpperCase() === 'PENDING';
  let headerIcon = '📅';
  let headerTitle = 'ACCOUNTS & COMPLIANCE REMINDER';

  if (milestone && active) {
    if (milestone.type === 'overdue') {
      headerIcon = '🚨';
      headerTitle = `OVERDUE COMPLIANCE ALERT (${milestone.daysOverdue} DAY${milestone.daysOverdue > 1 ? 'S' : ''} OVERDUE)`;
    } else if (milestone.type === 'due_today') {
      headerIcon = '🚨';
      headerTitle = 'URGENT: DEADLINE DUE TODAY';
    } else if (milestone.type === 'due_tomorrow') {
      headerIcon = '⏳';
      headerTitle = 'URGENT: DEADLINE DUE TOMORROW';
    } else if (milestone.type === 'upcoming') {
      headerIcon = '🕒';
      headerTitle = `UPCOMING DEADLINE (${milestone.daysLeft} DAYS REMAINING)`;
    }
  }

  let msg = `${headerIcon} *${headerTitle}*\n\n`;
  msg += `Hello *${recipientName}*,\n`;
  msg += `Please review the following Accounts Calendar details.\n\n`;
  msg += formatAccountsEventDetails(event) + '\n\n';
  if (active) {
    msg += 'Please review and arrange the required payment or action.\n\n';
  }
  msg += `🏢 *INTER EXT WORKFLOW ERP • Accounts Department*`;

  return msg;
}

function formatAccountsEventsSummary(events, period) {
  const pending = events.filter(event => (event.status || 'pending').toLowerCase() === 'pending');
  const knownTotal = pending.reduce((total, event) => total + (Number(event.amount) > 0 ? Number(event.amount) : 0), 0);
  const missing = pending.filter(event => !(Number(event.amount) > 0)).length;
  const summary = [
    '📅 *ACCOUNTS CALENDAR — EVENT SUMMARY*',
    `*Period:* ${period}`,
    `*Events:* ${events.length} · *Pending:* ${pending.length}`,
    `*Known pending total:* ₹ ${knownTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
  ];
  if (missing) summary.push(`*Pending amounts not recorded:* ${missing}`);
  return summary.join('\n') + '\n\n' +
    events.map((event, index) => `*${index + 1}.* ${formatAccountsEventDetails(event)}`).join('\n\n──────────\n\n') +
    '\n\n🏢 *INTER EXT WORKFLOW ERP • Accounts Department*';
}

module.exports = {
  formatAccountsEventWhatsAppMessage,
  formatAccountsEventsSummary,
  cleanPhoneNumber,
  cleanPhoneNumbers,
  formatTripWhatsAppMessage,
  generateWhatsAppUrl,
  sendAutomatedWhatsApp,
  dispatchTripNotification
};
