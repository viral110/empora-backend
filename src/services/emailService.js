const axios = require('axios');

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Send a generic HTML email using Brevo SMTP API.
 * @param {Object} params - { to, subject, htmlContent }
 * @returns {Promise<Object>} API response data
 */
async function sendEmail({ to, subject, htmlContent }) {
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'noreply@empora.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'Empora Team';
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    console.warn('BREVO_API_KEY is not defined. Email transmission skipped.');
    return { skipped: true };
  }

  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: to }],
    subject,
    htmlContent
  };

  const response = await axios.post(BREVO_API_URL, payload, {
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json'
    }
  });

  return response.data;
}

/**
 * Send welcome credentials email to new employees.
 * @param {string} to - Recipient email
 * @param {string} name - Employee name
 * @param {string} tempPassword - Temporary password
 */
async function sendCredentialsEmail(to, name, tempPassword) {
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Welcome to Empora</title>
      <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333333; line-height: 1.6; margin: 0; padding: 0; background-color: #f9f9f9; }
        .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 8px; border: 1px solid #e0e0e0; overflow: hidden; box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05); }
        .header { background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 30px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 40px 30px; }
        .welcome-msg { font-size: 18px; font-weight: bold; margin-bottom: 20px; color: #1e1b4b; }
        .credentials-box { background-color: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 6px; padding: 20px; margin: 25px 0; font-family: monospace; font-size: 16px; }
        .credentials-row { margin: 10px 0; display: flex; justify-content: space-between; }
        .label { font-weight: bold; color: #4b5563; }
        .value { color: #111827; }
        .footer { background-color: #f3f4f6; text-align: center; padding: 20px; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Welcome to Empora</h1>
        </div>
        <div class="content">
          <div class="welcome-msg">Hello, ${name}!</div>
          <p>Your administrator has registered your account on the Empora Employee platform. You can now download the app and log in using the temporary credentials below:</p>
          <div class="credentials-box">
            <div class="credentials-row">
              <span class="label">Email:</span>
              <span class="value">${to}</span>
            </div>
            <div class="credentials-row">
              <span class="label">Temporary Password:</span>
              <span class="value">${tempPassword}</span>
            </div>
          </div>
          <p style="color: #ef4444; font-weight: 500;">Please note: You will be required to change your password immediately upon your first login for security purposes.</p>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Empora Team. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: 'Welcome to Empora - Your Account Credentials',
    htmlContent
  });
}

/**
 * Send password reset link email.
 * @param {string} to - Recipient email
 * @param {string} resetLink - Web/deep link to reset the password
 */
async function sendPasswordResetEmail(to, resetLink) {
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Reset your Empora Password</title>
      <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333333; line-height: 1.6; margin: 0; padding: 0; background-color: #f9f9f9; }
        .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 8px; border: 1px solid #e0e0e0; overflow: hidden; box-shadow: 0 4px 10px rgba(0, 0, 0, 0.05); }
        .header { background: linear-gradient(135deg, #f59e0b, #d97706); padding: 30px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
        .content { padding: 40px 30px; text-align: center; }
        .instructions { font-size: 16px; margin-bottom: 30px; color: #374151; }
        .btn-container { margin: 30px 0; }
        .btn { background-color: #d97706; color: #ffffff !important; padding: 12px 30px; text-decoration: none; font-size: 16px; font-weight: bold; border-radius: 6px; box-shadow: 0 4px 6px rgba(217, 119, 6, 0.2); display: inline-block; }
        .link-alternative { font-size: 12px; color: #9ca3af; margin-top: 35px; word-break: break-all; }
        .footer { background-color: #f3f4f6; text-align: center; padding: 20px; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Reset Password Request</h1>
        </div>
        <div class="content">
          <p class="instructions">We received a request to reset your password. If you didn't make this request, you can safely ignore this email.</p>
          <div class="btn-container">
            <a href="${resetLink}" class="btn">Reset Password</a>
          </div>
          <p class="instructions">This link is valid for a limited time.</p>
          <div class="link-alternative">
            If the button doesn't work, copy and paste this link in your browser:<br>
            <a href="${resetLink}" style="color: #d97706;">${resetLink}</a>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Empora Team. All rights reserved.
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: 'Empora - Password Reset Request',
    htmlContent
  });
}

module.exports = {
  sendEmail,
  sendCredentialsEmail,
  sendPasswordResetEmail
};
