// src/utils/emailSender.js
const nodemailer = require('nodemailer');

// Configure Nodemailer transporter with better error handling
let transporter = null;

try {
  // Check if email configuration is available
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('Email configuration not found. Email service will be disabled.');
  } else {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.ethereal.email',
      port: parseInt(process.env.EMAIL_PORT || '587', 10),
      secure: process.env.EMAIL_SECURE === 'true',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      // Add timeout settings to prevent hanging
      connectionTimeout: 60000, // 60 seconds
      greetingTimeout: 30000,   // 30 seconds
      socketTimeout: 60000,     // 60 seconds
    });

    // Test the connection
    transporter.verify((error, success) => {
      if (error) {
        console.error('❌ Email service connection failed:', error.message);
        console.log('⚠️  Email service will be disabled. Check your .env configuration.');
        transporter = null;
      } else {
        console.log('✅ Email service connected successfully!');
      }
    });
  }
} catch (error) {
  console.error('❌ Failed to initialize email service:', error.message);
  transporter = null;
}

const emailSender = {
  /**
   * Sends an email.
   * @param {string} to - Recipient email address.
   * @param {string} subject - Email subject.
   * @param {string} text - Plain text body of the email.
   * @param {string} [html] - HTML body of the email (optional).
   * @returns {Promise<object>} Info about the sent message.
   */
  sendEmail: async (to, subject, text, html) => {
    try {
      // Check if email service is configured
      if (!transporter) {
        console.log('Email service not configured. Skipping email to:', to);
        return { messageId: 'email_disabled' };
      }

      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM || '"Detailers University" <no-reply@detailersuni.com>',
        to,
        subject,
        text,
        html: html || text, // Use HTML if provided, otherwise plain text
      });
      console.log('Message sent: %s', info.messageId);
      // Preview only if using Ethereal account
      if (process.env.EMAIL_HOST === 'smtp.ethereal.email') {
        console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
      }
      return info;
    } catch (error) {
      console.error('Error sending email:', error);
      throw new Error(`Failed to send email to ${to}: ${error.message}`);
    }
  },
};

module.exports = emailSender;
