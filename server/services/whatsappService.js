/**
 * WhatsApp & System Dispatch Service for INTER EXT WORKFLOW ERP
 * Handles formatted trip notifications, phone sanitization, direct WhatsApp links,
 * and automated webhook / API delivery.
 */

const https = require('https');
const http = require('http');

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
 * Attempts automated delivery if an external WhatsApp gateway/webhook is configured
 */
async function sendAutomatedWhatsApp(cleanPhone, message) {
  const apiUrl = process.env.WHATSAPP_API_URL;
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_TOKEN;

  if (!apiUrl || !cleanPhone) {
    return { automated: false, reason: 'No external automated WhatsApp gateway configured' };
  }

  try {
    const urlObj = new URL(apiUrl);
    const postData = JSON.stringify({
      phone: cleanPhone,
      to: cleanPhone,
      message,
      text: message
    });

    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      timeout: 5000
    };

    const client = urlObj.protocol === 'https:' ? https : http;

    return new Promise((resolve) => {
      const req = client.request(options, (res) => {
        let responseBody = '';
        res.on('data', chunk => responseBody += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ automated: true, status: 'delivered', response: responseBody });
          } else {
            resolve({ automated: false, status: 'error', statusCode: res.statusCode, response: responseBody });
          }
        });
      });

      req.on('error', (e) => resolve({ automated: false, error: e.message }));
      req.on('timeout', () => {
        req.destroy();
        resolve({ automated: false, error: 'Request timeout' });
      });

      req.write(postData);
      req.end();
    });
  } catch (err) {
    return { automated: false, error: err.message };
  }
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
function formatAccountsEventWhatsAppMessage(event, recipientName = 'Developer') {
  const title = event.title || 'Accounts Deadline / Event';
  const category = (event.event_category || 'Statutory / Bill').toUpperCase().replace('_', ' ');
  const date = event.event_date || 'Upcoming';
  const time = event.due_time || '17:00';
  const amount = event.amount ? `₹ ${Number(event.amount).toLocaleString('en-IN')}` : null;
  const fineRisk = event.fine_risk || (event.is_critical ? 'Late filing fees & compliance penalties applicable' : null);
  const status = (event.status || 'pending').toUpperCase();

  let msg = `📅 *ACCOUNTS & COMPLIANCE ALERT*\n\n`;
  msg += `Hello *${recipientName}*,\n`;
  msg += `The following Accounts Department event requires prompt attention:\n\n`;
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
  msg += `_Please review in the Accounts Calendar to ensure timely filing and avoid compliance fines._\n`;
  msg += `_INTER EXT WORKFLOW ERP • Accounts Department_`;

  return msg;
}

module.exports = {
  formatAccountsEventWhatsAppMessage,
  cleanPhoneNumber,
  formatTripWhatsAppMessage,
  generateWhatsAppUrl,
  sendAutomatedWhatsApp,
  dispatchTripNotification
};
