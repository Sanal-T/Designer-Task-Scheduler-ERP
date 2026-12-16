/**
 * Native Local WhatsApp Gateway Service for INTER EXT WORKFLOW ERP
 * Powered by @whiskeysockets/baileys multi-device protocol.
 * Enables 100% automatic server-side WhatsApp dispatch directly from the company's
 * own phone via 1-click QR code pairing, completely eliminating third-party bots and fees.
 */

const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  jidNormalizedUser,
  generateMessageIDV2,
  Browsers,
  DisconnectReason
} = require('@whiskeysockets/baileys');

const AUTH_DIR = path.join(__dirname, '../whatsapp_auth');

// Singleton State
let sock = null;
let currentQRDataUrl = null;
let isConnected = false;
let connectedUser = null;
let ioInstance = null;
let isConnecting = false;

// Ensure auth directory exists
if (!fs.existsSync(AUTH_DIR)) {
  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  } catch (e) {
    console.error('[LocalWhatsApp] Failed to create auth directory:', e.message);
  }
}

/**
 * Initializes or restores the local WhatsApp connection
 */
async function startLocalWhatsApp(io = null) {
  if (io) ioInstance = io;
  if (isConnecting || isConnected) return;

  try {
    isConnecting = true;
    console.log('[LocalWhatsApp] Initializing WhatsApp session...');

    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

    // Keep the Web protocol version paired with the installed connector.
    sock = makeWASocket({
      auth: state,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      logger: pino({ level: 'silent' }),
      browser: Browsers.ubuntu('Chrome')
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      // New QR Code generated for pairing
      if (qr) {
        try {
          currentQRDataUrl = await QRCode.toDataURL(qr, { margin: 2, scale: 7 });
          console.log('[LocalWhatsApp] New QR Code generated for device pairing');
          if (ioInstance) {
            ioInstance.emit('whatsapp_gateway_qr', { qr: currentQRDataUrl });
          }
        } catch (qrErr) {
          console.error('[LocalWhatsApp] QR render error:', qrErr.message);
        }
      }

      // Connection opened successfully
      if (connection === 'open') {
        isConnected = true;
        currentQRDataUrl = null;
        isConnecting = false;
        const userJid = sock?.user?.id || '';
        const phone = jidNormalizedUser(userJid).split('@')[0];
        connectedUser = {
          jid: userJid,
          phone,
          name: sock?.user?.name || 'Inter Ext ERP'
        };

        console.log(`[LocalWhatsApp] ✅ Successfully connected to WhatsApp as +${phone}`);
        if (ioInstance) {
          ioInstance.emit('whatsapp_gateway_status', {
            connected: true,
            user: connectedUser
          });
        }
      }

      // Connection closed
      if (connection === 'close') {
        isConnected = false;
        currentQRDataUrl = null;
        connectedUser = null;
        isConnecting = false;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log(`[LocalWhatsApp] Connection closed (status: ${statusCode}). Reconnect: ${shouldReconnect}`);

        if (ioInstance) {
          ioInstance.emit('whatsapp_gateway_status', {
            connected: false,
            user: null
          });
        }

        if (statusCode === DisconnectReason.loggedOut) {
          console.log('[LocalWhatsApp] Device was logged out. Cleaning up credentials...');
          cleanupAuthFolder();
          currentQRDataUrl = null;
          connectedUser = null;
          // Restart to present a fresh QR code
          setTimeout(() => startLocalWhatsApp(ioInstance), 2000);
        } else if (shouldReconnect) {
          // Reconnect with exponential backoff
          setTimeout(() => startLocalWhatsApp(ioInstance), 3500);
        }
      }
    });
  } catch (err) {
    isConnecting = false;
    console.error('[LocalWhatsApp] Fatal startup error:', err.message);
  }
}

/**
 * Clean up credentials folder when logged out
 */
function cleanupAuthFolder() {
  try {
    if (fs.existsSync(AUTH_DIR)) {
      const files = fs.readdirSync(AUTH_DIR);
      for (const file of files) {
        fs.unlinkSync(path.join(AUTH_DIR, file));
      }
    }
  } catch (e) {
    console.warn('[LocalWhatsApp] Error cleaning auth folder:', e.message);
  }
}

/**
 * Sends a message automatically through the local linked WhatsApp device
 */
async function sendLocalWhatsAppMessage(rawPhone, message) {
  if (!sock || !isConnected) {
    return {
      automated: false,
      reason: 'Local WhatsApp Gateway is not linked. Scan the QR code in Accounts Calendar to link your phone.'
    };
  }

  try {
    const cleanDigits = String(rawPhone).replace(/\D/g, '');
    let formattedPhone = cleanDigits;
    if (cleanDigits.length === 10) formattedPhone = `91${cleanDigits}`;
    if (cleanDigits.length === 11 && cleanDigits.startsWith('0')) formattedPhone = `91${cleanDigits.slice(1)}`;

    const jid = `${formattedPhone}@s.whatsapp.net`;

    // A locally generated message ID alone does not confirm server acceptance.
    const connection = sock;
    const messageId = generateMessageIDV2(connection.user.id);
    let onAck;
    let timeout;
    const acknowledged = new Promise(resolve => {
      onAck = ({ attrs }) => {
        if (attrs.id === messageId) resolve(attrs.error ? 'rejected' : 'accepted');
      };
      connection.ws.on('CB:ack,class:message', onAck);
    });
    try {
      const result = await connection.sendMessage(jid, { text: message }, { messageId });
      if (result?.key?.id !== messageId) return { automated: false, reason: 'Missing WhatsApp message ID' };
      const status = await Promise.race([acknowledged, new Promise(resolve => {
        timeout = setTimeout(() => resolve('unconfirmed'), 15000);
      })]);
      if (status !== 'accepted') return { automated: false, reason: status, status };
    } finally {
      clearTimeout(timeout);
      connection.ws.off('CB:ack,class:message', onAck);
    }

    return {
      automated: true,
      provider: 'local_gateway',
      status: 'sent',
      phone: formattedPhone,
      messageId
    };
  } catch (err) {
    console.error('[LocalWhatsApp] Send error:', err.message, err.output?.statusCode, err.stack?.split('\n').slice(1, 6).join('\n'));
    return {
      automated: false,
      provider: 'local_gateway',
      error: err.message
    };
  }
}

/**
 * Returns current status and QR data url
 */
function getLocalWhatsAppStatus() {
  return {
    connected: isConnected,
    isConnecting,
    user: connectedUser,
    qr: currentQRDataUrl
  };
}

/**
 * Manually unlinks device and wipes credentials
 */
async function unlinkLocalWhatsApp() {
  try {
    isConnected = false;
    currentQRDataUrl = null;
    connectedUser = null;
    if (sock) {
      try {
        await sock.logout();
      } catch (e) {}
      sock = null;
    }
    cleanupAuthFolder();
    if (ioInstance) {
      ioInstance.emit('whatsapp_gateway_status', { connected: false, user: null });
    }
    // Re-initialize to generate a fresh QR
    setTimeout(() => startLocalWhatsApp(ioInstance), 1500);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = {
  startLocalWhatsApp,
  sendLocalWhatsAppMessage,
  getLocalWhatsAppStatus,
  unlinkLocalWhatsApp
};
