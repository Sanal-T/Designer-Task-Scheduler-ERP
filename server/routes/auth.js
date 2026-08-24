const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const fs = require('fs');
const db = require('../database');

// In-memory store for 6-digit Security OTPs
const otpStore = new Map();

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

// Helper to send real OTP Email
async function sendOtpEmail(targetEmail, employeeName, otpCode) {
  const htmlContent = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
      <div style="text-align: center; padding-bottom: 16px; border-bottom: 1px solid #f1f5f9;">
        <h2 style="color: #2563eb; margin: 0; font-size: 20px; font-weight: 800;">DesignerTaskHub Security System</h2>
        <p style="color: #64748b; font-size: 12px; margin-top: 4px;">Front Office Operations & Task Management</p>
      </div>

      <div style="padding: 24px 0;">
        <h3 style="color: #0f172a; margin-top: 0; font-size: 16px;">Security Verification Code (OTP)</h3>
        <p style="color: #334155; font-size: 14px; line-height: 1.5;">Hello <strong>${employeeName}</strong>,</p>
        <p style="color: #334155; font-size: 14px; line-height: 1.5;">You requested a password change/reset for your station account. Your 6-digit Security OTP code is:</p>
        
        <div style="text-align: center; margin: 28px 0;">
          <span style="font-family: Consolas, monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #2563eb; background-color: #eff6ff; padding: 12px 28px; border-radius: 12px; border: 1px solid #dbeafe; display: inline-block;">
            ${otpCode}
          </span>
        </div>

        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">This OTP code is valid for <strong>10 minutes</strong>.</p>
      </div>

      <div style="padding-top: 16px; border-top: 1px solid #f1f5f9; text-align: center;">
        <p style="color: #94a3b8; font-size: 11px; margin: 0;">DesignerTaskHub Automated Security Dispatch</p>
      </div>
    </div>
  `;

  const isConfigured = !!(
    process.env.SMTP_USER &&
    !process.env.SMTP_USER.includes('your-company-email') &&
    process.env.SMTP_PASS
  );

  console.log(`=================================================`);
  console.log(` OUTBOUND EMAIL OTP DISPATCH LOG`);
  console.log(` Target Account: ${employeeName}`);
  console.log(` Recipient Email: ${targetEmail}`);
  console.log(` Generated Security OTP: ${otpCode}`);
  console.log(`=================================================`);

  if (isConfigured) {
    try {
      await getTransporter().sendMail({
        from: `"DesignerTaskHub Security" <${process.env.SMTP_USER}>`,
        to: targetEmail,
        subject: `🔒 ${otpCode} is your Security OTP Code`,
        html: htmlContent
      });
      console.log(`[SMTP SUCCESS] Sent Security OTP ${otpCode} to ${targetEmail}`);
      return { success: true };
    } catch (err) {
      console.error('[SMTP ERROR]', err.message);
      return { success: false, error: err.message };
    }
  } else {
    return {
      success: true,
      notice: `SMTP not configured in server/.env. Generated OTP: ${otpCode}`
    };
  }
}

// Login Endpoint (Password Protected)
router.post('/login', (req, res) => {
  const { name, password } = req.body;

  if (!name || !password) {
    return res.status(400).json({ error: 'Please select an account and enter your password.' });
  }

  db.get("SELECT id, name, role, specialization, email, phone, password, status FROM users WHERE name = ?", [name], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: 'Employee account profile not found.' });
    }

    if (row.password !== password) {
      return res.status(401).json({ error: 'Incorrect password for selected employee account.' });
    }

    const userObj = {
      id: row.id,
      name: row.name,
      role: row.role,
      specialization: row.specialization,
      email: row.email,
      phone: row.phone,
      status: row.status
    };

    res.json({ message: 'Authentication successful.', user: userObj });
  });
});

// Request 6-Digit Security OTP Endpoint
router.post('/send-otp', async (req, res) => {
  const { name } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Please select account name.' });
  }

  db.get("SELECT id, name, email FROM users WHERE name = ?", [name], async (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Account profile not found.' });

    const targetEmail = (row.email || `${row.name.toLowerCase().replace(/\s+/g, '')}@company.com`).trim();
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();

    otpStore.set(row.name, {
      otp: generatedOtp,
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

    res.json({
      message: `Security OTP code sent to registered email (${maskedEmail}).`,
      sentEmail: mailResult.success,
      maskedEmail
    });
  });
});

// Verify Security OTP & Reset Password Endpoint
router.post('/reset-password', (req, res) => {
  const { name, otp, newPassword } = req.body;

  if (!name || !otp || !newPassword) {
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
    return res.status(400).json({ error: 'Invalid 6-digit Security OTP code.' });
  }

  db.get("SELECT id, name, role FROM users WHERE name = ?", [name], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Account not found.' });

    db.run("UPDATE users SET password = ? WHERE id = ?", [newPassword, row.id], function(uErr) {
      if (uErr) return res.status(500).json({ error: uErr.message });

      otpStore.delete(name);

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
    smtpPass: process.env.SMTP_PASS || '',
    smtpPassMasked: process.env.SMTP_PASS ? `${process.env.SMTP_PASS.slice(0, 3)}••••••••` : ''
  });
});

// Save SMTP Credentials to server/.env with Automatic Test Dispatch
router.post('/smtp-config', async (req, res) => {
  const { smtpHost, smtpPort, smtpUser, smtpPass } = req.body;

  if (!smtpUser || !smtpPass) {
    return res.status(400).json({ error: 'Gmail Address (SMTP_USER) and App Password (SMTP_PASS) are required.' });
  }

  const cleanUser = smtpUser.trim();
  const cleanPass = smtpPass.trim().replace(/\s+/g, '');

  process.env.SMTP_HOST = smtpHost || 'smtp.gmail.com';
  process.env.SMTP_PORT = smtpPort || '587';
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

    updateEnvVar('SMTP_HOST', process.env.SMTP_HOST);
    updateEnvVar('SMTP_PORT', process.env.SMTP_PORT);
    updateEnvVar('SMTP_USER', cleanUser);
    updateEnvVar('SMTP_PASS', cleanPass);

    fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');

    const testOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const testResult = await sendOtpEmail(cleanUser, 'System Administrator', testOtp);

    if (testResult.success) {
      res.json({
        message: `Gmail SMTP configured successfully! Sent test OTP email (${testOtp}) to ${cleanUser}.`,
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

module.exports = router;
