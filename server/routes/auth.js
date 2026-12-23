const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const fs = require('fs');
const os = require('os');
const dns = require('dns');
const db = require('../database');
const passwords = require('../services/passwords');

// In-memory store for 6-digit Security OTPs
const otpStore = new Map();

// In-memory store for force-logged-out/revoked sessions (userId/name -> timestamp)
const revokedSessions = new Map();

// Bind enquiry dispatch to a verified sign-in, independent of editable user headers.
const access = require('../services/access');
const dispatchSessions = access.sessions;
router.requireDispatchSession = (req, res, next) => {
  const token = req.headers.cookie?.match(/(?:^|;\s*)erp_dispatch=([a-f0-9]{64})(?:;|$)/)?.[1];
  const session = dispatchSessions.get(token);
  if (!session || session.expires <= Date.now() || String(session.id) !== req.headers['x-user-id']) {
    return res.status(401).json({ error: 'Sign in to the ERP again to send WhatsApp messages.' });
  }
  req.dispatchUserId = session.id;
  next();
};

router.post('/dispatch-logout', (req, res) => {
  const token = req.headers.cookie?.match(/(?:^|;\s*)erp_dispatch=([a-f0-9]{64})(?:;|$)/)?.[1];
  access.remove(token);
  const cookieOpts = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.SECURE_COOKIES === 'true' || req.secure
  };
  res.clearCookie('erp_dispatch', { ...cookieOpts, path: '/api' });
  res.clearCookie('erp_dispatch', { ...cookieOpts, path: '/' });
  res.sendStatus(204);
});

const revokeDispatchSessions = access.revoke;

// Helper to get active Nodemailer Transporter
function getTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    }
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper to send real OTP Email
async function sendOtpEmail(targetEmail, employeeName, otpCode) {
  const safeName = escapeHtml(employeeName);
  const safeOtp = escapeHtml(otpCode);
  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <div style="text-align: center; padding-bottom: 16px; border-bottom: 1px solid #f1f5f9;">
        <h2 style="color: #2563eb; margin: 0; font-size: 20px; font-weight: 800;">INTER EXT WORKFLOW ERP Security System</h2>
        <p style="color: #64748b; font-size: 12px; margin-top: 4px;">Front Office Operations & Task Management</p>
      </div>

      <div style="padding: 24px 0;">
        <h3 style="color: #0f172a; margin-top: 0; font-size: 16px;">Security Verification Code (OTP)</h3>
        <p style="color: #334155; font-size: 14px; line-height: 1.5;">Hello <strong>${safeName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.5;">You requested a password change/reset for your station account. Your 6-digit Security OTP code is:</p>
        
        <div style="text-align: center; margin: 28px 0;">
          <span style="font-family: Consolas, monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #2563eb; background-color: #eff6ff; padding: 12px 28px; border-radius: 12px; border: 1px solid #dbeafe; display: inline-block;">
            ${safeOtp}
          </span>
        </div>

        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">This OTP code is valid for <strong>10 minutes</strong>.</p>
      </div>

      <div style="padding-top: 16px; border-top: 1px solid #f1f5f9; text-align: center;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">INTER EXT WORKFLOW ERP Automated Security Dispatch</p>
      </div>
    </div>
  `;

  const isConfigured = !!(
    process.env.SMTP_USER &&
    !process.env.SMTP_USER.includes('your-company-email') &&
    process.env.SMTP_PASS
  );

  if (isConfigured) {
    try {
      await getTransporter().sendMail({
        from: `"INTER EXT WORKFLOW ERP Security" <${process.env.SMTP_USER}>`,
        to: targetEmail,
        subject: `🔒 ${otpCode} is your Security OTP Code`,
        html: htmlContent
      });
      return { success: true };
    } catch (err) {
      console.error('[SMTP ERROR]', err.message);
      return { success: false, error: err.message };
    }
  } else {
    return { success: false, error: 'SMTP is not configured.' };
  }
}

// Helper to determine the system's real IPv4 LAN address (e.g. 192.168.1.88)
function getSystemLanIp() {
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const iface of ifaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal && iface.address && !iface.address.startsWith('127.')) {
          return iface.address;
        }
      }
    }
  } catch (e) {}
  return '192.168.1.88';
}

// Helper to extract authoritative full client IP address (e.g. 192.168.1.88)
function getClientIp(req) {
  if (process.env.STAFF_ORIGINS) return req.ip;
  // 1. Probed client LAN IP from request body or header
  const clientCandidate = req.body?.clientIp || req.headers['x-client-ip'] || req.headers['x-client-lan-ip'];
  if (clientCandidate && typeof clientCandidate === 'string' && clientCandidate.includes('.')) {
    const cleanCand = clientCandidate.trim();
    if (!cleanCand.startsWith('127.') && cleanCand !== '::1') {
      return cleanCand;
    }
  }

  let ip = '';
  const xForwardedFor = req.headers['x-forwarded-for'];
  if (xForwardedFor) {
    const list = xForwardedFor.split(',');
    ip = list[0].trim();
  }
  if (!ip) ip = req.headers['x-real-ip'];
  if (!ip) ip = req.headers['cf-connecting-ip'];
  if (!ip) ip = req.ip;
  if (!ip && req.socket) ip = req.socket.remoteAddress;
  if (!ip && req.connection) ip = req.connection.remoteAddress;

  if (typeof ip === 'string') {
    ip = ip.trim();
    if (ip.startsWith('::ffff:')) {
      ip = ip.substring(7);
    }
  }

  // If request connects locally via loopback (127.0.0.1 or ::1), resolve to real network IPv4 (e.g. 192.168.1.88)
  if (!ip || ip === '::1' || ip === '127.0.0.1' || ip === 'localhost') {
    ip = getSystemLanIp();
  }

  return ip || getSystemLanIp();
}

// Helper to parse human-readable device & browser info
function parseDeviceInfo(ua) {
  if (!ua || typeof ua !== 'string') return 'Desktop (Browser)';

  let os = 'Unknown OS';
  if (/windows nt 10\.0/i.test(ua)) os = 'Windows 10/11';
  else if (/windows nt 6\.3/i.test(ua)) os = 'Windows 8.1';
  else if (/windows nt 6\.1/i.test(ua)) os = 'Windows 7';
  else if (/windows/i.test(ua)) os = 'Windows PC';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS Mac';
  else if (/android/i.test(ua)) os = 'Android Mobile';
  else if (/iphone/i.test(ua)) os = 'iPhone (iOS)';
  else if (/ipad/i.test(ua)) os = 'iPad (iPadOS)';
  else if (/linux/i.test(ua)) os = 'Linux PC';

  let browser = 'Browser';
  if (/edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = 'Apple Safari';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';

  return `${os} • ${browser}`;
}

// Record login attempt in database and emit real-time socket event
function logLoginAttempt({ userId = null, userName, role = null, ipAddress, userAgent = '', deviceInfo = '', status = 'success', failureReason = null }, io = null) {
  const nowIso = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO login_logs (user_id, user_name, role, ip_address, user_agent, device_info, status, failure_reason, logged_in_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run([userId, userName, role, ipAddress, userAgent, deviceInfo, status, failureReason, nowIso], function(err) {
    if (err) {
      console.error('[SECURITY AUDIT ERROR] Failed to record login attempt:', err.message);
      return;
    }

    const logEntry = {
      id: this.lastID,
      user_id: userId,
      user_name: userName,
      role: role,
      ip_address: ipAddress,
      user_agent: userAgent,
      device_info: deviceInfo,
      status: status,
      failure_reason: failureReason,
      logged_in_at: nowIso
    };

    console.log(`[SECURITY AUDIT] ${status === 'success' ? '✅ SUCCESS' : '🚨 INTRUSION ALERT'}: Account "${userName}" (${role || 'unverified'}) from IP ${ipAddress} [${deviceInfo}]${failureReason ? ` -> Reason: ${failureReason}` : ''}`);

    if (io) {
      (access.enabled ? io.to('security-admins') : io).emit('security_login_event', logEntry);
    }
  });
  stmt.finalize();
}

// Login Endpoint (Password Protected with Full IP & Intrusion Auditing)
router.post('/login', (req, res) => {
  const { name, password } = req.body || {};
  const ipAddress = getClientIp(req);
  const userAgent = req.headers['user-agent'] || '';
  const deviceInfo = parseDeviceInfo(userAgent);
  const io = req.app.get('io');

  if (typeof name !== 'string' || typeof password !== 'string' || !name || !password) {
    logLoginAttempt({
      userId: null,
      userName: typeof name === 'string' && name ? name : 'Unknown Attempt',
      role: 'unspecified',
      ipAddress,
      userAgent,
      deviceInfo,
      status: 'failed',
      failureReason: 'Missing Account Name or Password'
    }, io);

    return res.status(400).json({ error: 'Please select an account and enter your password.' });
  }

  db.get("SELECT id, name, role, specialization, department, email, phone, password, status FROM users WHERE name = ?", [name], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      logLoginAttempt({
        userId: null,
        userName: name,
        role: 'unregistered',
        ipAddress,
        userAgent,
        deviceInfo,
        status: 'failed',
        failureReason: 'Account profile not found'
      }, io);

      return res.status(404).json({ error: 'Employee account profile not found.' });
    }

    if (['inactive', 'disabled', 'suspended'].includes(row.status?.toLowerCase())) {
      logLoginAttempt({
        userId: row.id,
        userName: row.name,
        role: row.role,
        ipAddress,
        userAgent,
        deviceInfo,
        status: 'failed',
        failureReason: `Account is ${row.status}`
      }, io);

      return res.status(401).json({ error: 'This employee account is currently inactive. Contact your administrator.' });
    }

    if (!passwords.verify(password, row.password)) {
      logLoginAttempt({
        userId: row.id,
        userName: row.name,
        role: row.role,
        ipAddress,
        userAgent,
        deviceInfo,
        status: 'failed',
        failureReason: 'Incorrect password attempt'
      }, io);

      return res.status(401).json({ error: 'Incorrect password for selected employee account.' });
    }

    // Successful Login - Record Audit Log
    logLoginAttempt({
      userId: row.id,
      userName: row.name,
      role: row.role,
      ipAddress,
      userAgent,
      deviceInfo,
      status: 'success',
      failureReason: null
    }, io);

    // Clear any previous revoked state for this user
    revokedSessions.delete(row.id);
    revokedSessions.delete(row.name);

    const nowIso = new Date().toISOString();
    // Update user record with last login IP and active time
    db.run(
      "UPDATE users SET last_login_ip = ?, last_login_at = ?, last_active_at = ?, last_device = ? WHERE id = ?",
      [ipAddress, nowIso, nowIso, deviceInfo, row.id],
      () => {}
    );

    const userObj = {
      id: row.id,
      name: row.name,
      role: row.role,
      specialization: row.specialization,
      department: row.department,
      email: row.email,
      phone: row.phone,
      status: row.status,
      last_login_ip: ipAddress,
      last_device: deviceInfo
    };

    revokeDispatchSessions(null);
    const token = require('node:crypto').randomBytes(32).toString('hex');
    const maxAge = 24 * 60 * 60 * 1000;
    if (access.enabled) {
      access.remove(access.token(req));
      res.clearCookie('erp_dispatch', { path: '/api' });
    }
    dispatchSessions.set(token, { ...userObj, id: Number(row.id), expires: Date.now() + maxAge, sockets: new Set() });
    res.cookie('erp_dispatch', token, { httpOnly: true, sameSite: 'strict', path: access.enabled ? '/' : '/api', secure: process.env.SECURE_COOKIES === 'true' || req.secure, maxAge });
    res.json({ message: 'Authentication successful.', user: userObj });
  });
});

// Request 6-Digit Security OTP Endpoint
router.post('/send-otp', async (req, res) => {
  const { name } = req.body || {};

  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Please select account name.' });
  }

  // Prune expired OTP entries
  const now = Date.now();
  for (const [key, entry] of otpStore) {
    if (now > entry.expiresAt) otpStore.delete(key);
  }

  db.get("SELECT id, name, email FROM users WHERE name = ?", [name], async (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Account profile not found.' });

    const targetEmail = row.email?.trim();
    if (!targetEmail) return res.status(400).json({ error: 'No registered email for this account.' });
    const generatedOtp = require('node:crypto').randomInt(100000, 1000000).toString();

    otpStore.set(row.name, {
      otp: generatedOtp, attempts: 0,
      expiresAt: Date.now() + 10 * 60 * 1000 // 10 min
    });

    const maskEmail = (str) => {
      const parts = str.split('@');
      if (parts.length < 2) return str;
      const u = parts[0];
      return `${u[0]}***${u[u.length - 1]}@${parts[1]}`;
    };

    const maskedEmail = maskEmail(targetEmail);
    const mailResult = await sendOtpEmail(targetEmail, row.name, generatedOtp);

    if (!mailResult.success) {
      if (otpStore.get(row.name)?.otp === generatedOtp) otpStore.delete(row.name);
      return res.status(503).json({ error: 'OTP delivery failed. Contact your administrator.' });
    }
    res.json({
      message: `Security OTP code sent to registered email (${maskedEmail}).`,
      sentEmail: mailResult.success,
      maskedEmail
    });
  });
});

// Verify Security OTP & Reset Password Endpoint
router.post('/reset-password', (req, res) => {
  const { name, otp, newPassword } = req.body || {};

  if (typeof name !== 'string' || typeof otp !== 'string' || typeof newPassword !== 'string' || !name || !otp || !newPassword) {
    return res.status(400).json({ error: 'Account Name, Security OTP, and New Password are required.' });
  }

  if (newPassword.length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters long.' });
  }

  const record = otpStore.get(name);
  if (!record) {
    return res.status(400).json({ error: 'No active OTP request found. Please click "Send Security OTP" first.' });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(name);
    return res.status(400).json({ error: 'OTP has expired. Please request a new Security OTP.' });
  }

  if (record.otp !== otp.trim()) {
    if (++record.attempts >= 5) otpStore.delete(name);
    return res.status(400).json({ error: 'Invalid 6-digit Security OTP code.' });
  }

  otpStore.delete(name);
  db.get("SELECT id, name, role FROM users WHERE name = ?", [name], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Account not found.' });

    db.run("UPDATE users SET password = ? WHERE id = ?", [passwords.hash(newPassword), row.id], function(uErr) {
      if (uErr) return res.status(500).json({ error: uErr.message });

      access.revoke(row.id);

      res.json({
        message: `Password reset successfully verified for ${row.name}. You can now log in.`,
        user: row
      });
    });
  });
});

// GET Current SMTP Configuration Status
router.get('/smtp-config', (req, res) => {
  const isConfigured = !!(
    process.env.SMTP_USER &&
    !process.env.SMTP_USER.includes('your-company-email') &&
    process.env.SMTP_PASS
  );

  res.json({
    configured: isConfigured,
    smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
    smtpPort: process.env.SMTP_PORT || '587',
    smtpUser: process.env.SMTP_USER || '',
    smtpPassMasked: process.env.SMTP_PASS ? '••••••••' : ''
  });
});

// Save SMTP Credentials to server/.env with Automatic Test Dispatch
router.post('/smtp-config', async (req, res) => {
  const { smtpHost, smtpPort, smtpUser, smtpPass } = req.body || {};

  if (typeof smtpUser !== 'string' || typeof smtpPass !== 'string' || !smtpUser.trim() || !smtpPass.trim()) {
    return res.status(400).json({ error: 'Gmail Address (SMTP_USER) and App Password (SMTP_PASS) are required.' });
  }

  const cleanHost = (typeof smtpHost === 'string' ? smtpHost : 'smtp.gmail.com').replace(/[\r\n]/g, '').trim() || 'smtp.gmail.com';
  const parsedPort = parseInt(String(smtpPort || '587').replace(/[\r\n]/g, ''), 10);
  const cleanPort = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? String(parsedPort) : '587';
  const cleanUser = smtpUser.replace(/[\r\n]/g, '').trim();
  const cleanPass = smtpPass.replace(/[\r\n\s]+/g, '');

  process.env.SMTP_HOST = cleanHost;
  process.env.SMTP_PORT = cleanPort;
  process.env.SMTP_USER = cleanUser;
  process.env.SMTP_PASS = cleanPass;

  try {
    const envPath = path.join(__dirname, '../.env');
    let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

    const updateEnvVar = (key, val) => {
      const regex = new RegExp(`^${key}=.*$`, 'm');
      if (regex.test(envContent)) {
        envContent = envContent.replace(regex, `${key}=${val}`);
      } else {
        envContent += `\n${key}=${val}`;
      }
    };

    updateEnvVar('SMTP_HOST', cleanHost);
    updateEnvVar('SMTP_PORT', cleanPort);
    updateEnvVar('SMTP_USER', cleanUser);
    updateEnvVar('SMTP_PASS', cleanPass);

    fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');

    const testOtp = require('node:crypto').randomInt(100000, 1000000).toString();
    const testResult = await sendOtpEmail(cleanUser, 'System Administrator', testOtp);

    if (testResult.success) {
      res.json({
        message: `Gmail SMTP configured successfully! Sent test OTP email to ${cleanUser}.`,
        configured: true
      });
    } else {
      res.status(400).json({
        error: `SMTP saved, but test dispatch failed: ${testResult.error}`
      });
    }
  } catch (err) {
    console.error('Error saving SMTP config:', err);
    res.status(500).json({ error: 'Failed to write SMTP configuration to .env file' });
  }
});

// GET Client IP & Device Endpoint
router.get('/client-ip', (req, res) => {
  const ip = getClientIp(req);
  const device = parseDeviceInfo(req.headers['user-agent']);
  res.json({ ip, device });
});

// GET Real Windows PC Network Settings (Queries Host OS Network & Internet Ethernet settings)
router.get('/pc-network-settings', (req, res) => {
  try {
    const ifaces = os.networkInterfaces();
    let primaryIpv4 = '192.168.1.88';
    let primaryNetmask = '255.255.255.0';
    let primaryMac = '30-56-0F-1E-1A-F7';
    let adapterName = 'Ethernet';

    let found = false;
    for (const name of Object.keys(ifaces)) {
      for (const iface of ifaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('127.')) {
          primaryIpv4 = iface.address;
          primaryNetmask = iface.netmask || '255.255.255.0';
          if (iface.mac) {
            primaryMac = iface.mac.replace(/:/g, '-').toUpperCase();
          }
          adapterName = name;
          found = true;
          break;
        }
      }
      if (found) break;
    }

    const hostname = os.hostname() || 'DESKTOP-PTT96OO';
    const description = 'Realtek PCIe GbE Family Controller';
    const ipParts = primaryIpv4.split('.');
    const gateway = ipParts.length === 4 ? `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}.1` : '192.168.1.1';

    let dnsList = [];
    try {
      dnsList = dns.getServers().filter(s => !s.startsWith('127.'));
    } catch (_) {}
    const dnsStr = (dnsList && dnsList.length > 0) ? dnsList.join(', ') : '192.168.1.1, 8.8.8.8';

    res.json({
      hostname,
      adapterName,
      connectionName: adapterName,
      description,
      ipv4: primaryIpv4,
      netmask: primaryNetmask,
      gateway,
      dns: dnsStr,
      mac: primaryMac,
      ipAssignment: 'Manual',
      linkSpeed: '1000/1000 (Mbps)',
      networkProfile: 'Private network',
      status: 'Connected',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Active Session Ping / Heartbeat (Tracks online workstations in real-time)
router.post('/session-ping', (req, res) => {
  const { userId, name } = req.body || {};
  const numericUserId = Number(userId);
  if (!Number.isInteger(numericUserId) || numericUserId <= 0) {
    return res.status(400).json({ error: 'Missing or invalid userId' });
  }

  // If this user's session was remotely terminated
  if (revokedSessions.has(numericUserId) || (name && revokedSessions.has(name))) {
    return res.status(401).json({
      forceLogout: true,
      error: 'Your session has been terminated by Developer M S Arjun.'
    });
  }

  const ip = getClientIp(req);
  const device = parseDeviceInfo(req.headers['user-agent']);
  const nowIso = new Date().toISOString();

  db.run(
    "UPDATE users SET last_active_at = ?, last_login_ip = ?, last_device = ? WHERE id = ?",
    [nowIso, ip, device, numericUserId],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, ip, device, timestamp: nowIso });
    }
  );
});

// POST Remotely Terminate / Force Logout a Specific Workstation Session
router.post('/force-logout', (req, res) => {
  const { userId, targetName, ipAddress } = req.body || {};
  const numericUserId = Number(userId);
  const hasValidId = userId !== undefined && userId !== null && userId !== '' && Number.isInteger(numericUserId) && numericUserId > 0;
  const cleanTargetName = typeof targetName === 'string' && targetName.trim() ? targetName.trim() : null;

  if (!hasValidId && !cleanTargetName) {
    return res.status(400).json({ error: 'Missing userId or targetName' });
  }

  const io = req.app.get('io');
  const lookupSql = hasValidId && cleanTargetName
    ? "SELECT id, name, role, last_login_ip, last_device FROM users WHERE id = ? OR name = ?"
    : (hasValidId
      ? "SELECT id, name, role, last_login_ip, last_device FROM users WHERE id = ?"
      : "SELECT id, name, role, last_login_ip, last_device FROM users WHERE name = ?");
  const lookupParams = hasValidId && cleanTargetName
    ? [numericUserId, cleanTargetName]
    : (hasValidId ? [numericUserId] : [cleanTargetName]);

  db.get(lookupSql, lookupParams, (err, userRow) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!userRow) return res.status(404).json({ error: 'Workstation user profile not found.' });

    const targetId = userRow.id;
    const name = userRow.name;
    const role = userRow.role;
    const ip = ipAddress || userRow.last_login_ip || '192.168.1.88';

    // 1. Mark as revoked in memory
    revokeDispatchSessions(targetId);
    revokedSessions.set(Number(targetId), Date.now());
    revokedSessions.set(name, Date.now());

    // 2. Clear last_active_at in DB
    db.run("UPDATE users SET last_active_at = NULL WHERE id = ?", [targetId], (uErr) => {
      // 3. Log security audit event for remote termination
      logLoginAttempt({
        userId: targetId,
        userName: name,
        role,
        ipAddress: ip,
        deviceInfo: userRow.last_device || 'Workstation',
        status: 'failed',
        failureReason: 'Session Terminated / Remotely Logged Out by Developer M S Arjun'
      }, io);

      // 4. Emit real-time WebSocket events
      if (io) {
        io.emit('force_logout', {
          targetUserId: targetId,
          targetUserName: name,
          ipAddress: ip,
          reason: 'Your session has been terminated by Developer M S Arjun.'
        });
        io.emit('active_users_updated');
      }

      res.json({
        success: true,
        message: `Workstation session for ${name} (${role}) has been terminated.`,
        userId: targetId,
        userName: name
      });
    });
  });
});

// POST Terminate All Other Workstations Except Current Developer
router.post('/force-logout-all', (req, res) => {
  const { currentUserId, excludeUserId, excludeUserName } = req.body || {};
  const skipId = Number(excludeUserId || currentUserId || 0) || 0;
  const skipName = excludeUserName || 'M S Arjun';
  const io = req.app.get('io');

  db.all(
    "SELECT id, name, role, last_login_ip, last_device, last_active_at FROM users WHERE id != ? AND name != ? AND last_active_at IS NOT NULL",
    [skipId, skipName],
    (err, allUsers) => {
      if (err) return res.status(500).json({ error: err.message });

      const fifteenMinsAgo = Date.now() - 15 * 60 * 1000;
      const terminatedList = (allUsers || []).filter(u => {
        if (!u.last_active_at) return false;
        const t = new Date(u.last_active_at).getTime();
        return !isNaN(t) && t >= fifteenMinsAgo;
      });

      terminatedList.forEach(u => {
        revokeDispatchSessions(u.id);
        revokedSessions.set(Number(u.id), Date.now());
        revokedSessions.set(u.name, Date.now());

        logLoginAttempt({
          userId: u.id,
          userName: u.name,
          role: u.role,
          ipAddress: u.last_login_ip || '192.168.1.88',
          deviceInfo: u.last_device || 'Workstation',
          status: 'failed',
          failureReason: 'Session Terminated / Remotely Logged Out by Developer M S Arjun'
        }, io);
      });

      db.run("UPDATE users SET last_active_at = NULL WHERE id != ? AND name != ?", [skipId, skipName], () => {
        if (io) {
          io.emit('force_logout_all', {
            exceptUserId: skipId,
            exceptUserName: skipName,
            reason: 'All active sessions were remotely terminated by Developer M S Arjun.'
          });
          io.emit('active_users_updated');
        }

        res.json({
          success: true,
          count: terminatedList.length,
          message: `Successfully logged out ${terminatedList.length} active workstation(s).`
        });
      });
    }
  );
});

// GET System Login & IP Security Audit Logs (Date-wise & Filterable)
router.get('/login-logs', (req, res) => {
  const parsedLimit = parseInt(req.query.limit || '500', 10);
  const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 500, 1), 2000);
  const statusFilter = req.query.status || 'all';
  const search = (req.query.search || '').trim();
  const dateFilter = (req.query.date || '').trim();

  let query = "SELECT id, user_id, user_name, role, ip_address, user_agent, device_info, status, failure_reason, logged_in_at FROM login_logs";
  const whereClauses = [];
  const params = [];

  if (statusFilter === 'success' || statusFilter === 'failed') {
    whereClauses.push("status = ?");
    params.push(statusFilter);
  }

  if (search) {
    const term = `%${search.toLowerCase()}%`;
    whereClauses.push("(LOWER(COALESCE(user_name, '')) LIKE ? OR LOWER(COALESCE(ip_address, '')) LIKE ? OR LOWER(COALESCE(device_info, '')) LIKE ? OR LOWER(COALESCE(role, '')) LIKE ?)");
    params.push(term, term, term, term);
  }

  if (dateFilter && dateFilter !== 'all') {
    whereClauses.push("substr(logged_in_at, 1, 10) = ?");
    params.push(dateFilter);
  }

  if (whereClauses.length > 0) {
    query += " WHERE " + whereClauses.join(" AND ");
  }

  query += " ORDER BY logged_in_at DESC, id DESC LIMIT ?";
  params.push(limit);

  db.all(query, params, (err, rawRows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const rows = (rawRows || []).map(r => {
      let localDate = '';
      let localTime = '';
      if (r.logged_in_at) {
        const d = new Date(r.logged_in_at);
        if (!isNaN(d.getTime())) {
          localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          localTime = d.toTimeString().split(' ')[0]; // HH:MM:SS
        } else {
          localDate = String(r.logged_in_at).substring(0, 10);
          localTime = String(r.logged_in_at).substring(11, 19);
        }
      }
      return {
        ...r,
        local_date: localDate,
        local_time: localTime
      };
    });

    db.get(`
      SELECT 
        COUNT(*) as totalLogins,
        SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successfulLogins,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failedAttempts,
        COUNT(DISTINCT ip_address) as uniqueIps
      FROM login_logs
    `, [], (statErr, stats) => {
      const statsObj = stats || {};

      db.all(`
        SELECT DISTINCT substr(logged_in_at, 1, 10) as log_date
        FROM login_logs
        WHERE logged_in_at IS NOT NULL
        ORDER BY log_date DESC
      `, [], (datesErr, dateRows) => {
        const availableDates = (dateRows || []).map(r => r.log_date).filter(Boolean);

        db.all(`
          SELECT id, name, role, specialization, email, last_login_ip, last_login_at, last_active_at, last_device
          FROM users
          WHERE last_active_at IS NOT NULL
          ORDER BY last_active_at DESC
          LIMIT 50
        `, [], (activeErr, allActive) => {
          const fifteenMinsAgo = Date.now() - 15 * 60 * 1000;
          const activeUsers = (allActive || []).filter(u => {
            if (!u.last_active_at) return false;
            const t = new Date(u.last_active_at).getTime();
            return !isNaN(t) && t >= fifteenMinsAgo;
          });
          const filteredActive = activeUsers.filter(u => !revokedSessions.has(Number(u.id)) && !revokedSessions.has(u.name));
          res.json({
            logs: rows || [],
            stats: {
              totalLogins: Number(statsObj.totallogins ?? statsObj.totalLogins) || 0,
              successfulLogins: Number(statsObj.successfullogins ?? statsObj.successfulLogins) || 0,
              failedAttempts: Number(statsObj.failedattempts ?? statsObj.failedAttempts) || 0,
              uniqueIps: Number(statsObj.uniqueips ?? statsObj.uniqueIps) || 0
            },
            availableDates,
            activeUsers: filteredActive,
            serverTime: new Date().toISOString()
          });
        });
      });
    });
  });
});

// DELETE Clear Login Security Audit Logs
router.delete('/login-logs', (req, res) => {
  db.run("DELETE FROM login_logs", [], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, message: 'All login security audit logs cleared.' });
  });
});

module.exports = router;
