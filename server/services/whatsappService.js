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
function formatAccountsEventWhatsAppMessage(event, recipientName = 'Developer', milestone = null) {
  const title = event.title || 'Accounts Deadline / Event';
  const category = (event.event_category || 'Statutory / Bill').toUpperCase().replace('_', ' ');
  const date = event.event_date || 'Upcoming';
  const time = event.due_time || '17:00';
  const amount = event.amount ? `₹ ${Number(event.amount).toLocaleString('en-IN')}` : null;
  const fineRisk = event.fine_risk || (event.is_critical ? 'Late filing fees & compliance penalties applicable' : null);
  const status = (event.status || 'pending').toUpperCase();

  let headerIcon = '📅';
  let headerTitle = 'ACCOUNTS & COMPLIANCE REMINDER';

  if (milestone) {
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
  msg += `This is an automated reminder from the Accounts Department:\n\n`;
  msg += `📌 *Event / Task:* ${title}\n`;
  msg += `🏷️ *Category:* ${category}\n`;
  msg += `📅 *Due Date:* ${date}\n`;
  msg += `⏰ *Cutoff Time:* ${time}\n`;
  if (amount) {
    msg += `💰 *Amount Due:* ${amount}\n`;
  }
  if (fineRisk) {
    msg += `🚨 *Fines / Penalty Risk:* ${fineRisk}\n`;
  }
  msg += `📊 *Status:* ${status}\n\n`;
  msg += `_Action Required: Please complete filing/payment in Accounts Calendar to avoid statutory fines & interest._\n\n`;
  msg += `🏢 *INTER EXT WORKFLOW ERP • Accounts Department*`;

  return msg;
}

module.exports = {
  formatAccountsEventWhatsAppMessage,
  cleanPhoneNumber,
  cleanPhoneNumbers,
  formatTripWhatsAppMessage,
  generateWhatsAppUrl,
  sendAutomatedWhatsApp,
  dispatchTripNotification
};
