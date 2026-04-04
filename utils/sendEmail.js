const nodemailer = require('nodemailer');

/**
 * @desc Generic utility to send emails via SMTP (Nodemailer)
 */
const sendEmail = async (options) => {
  // Create a transporter
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_PORT == 465, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER, // your SMTP username
      pass: process.env.SMTP_PASS, // your SMTP password
    },
  });

  // Define email options
  const mailOptions = {
    from: `"${process.env.FROM_NAME || 'Datab2b'}" <${process.env.FROM_EMAIL || 'support@datab2b.com'}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html,
  };

  // Add attachments if provided
  if (options.attachments && Array.isArray(options.attachments)) {
    mailOptions.attachments = options.attachments.map(att => ({
      filename: att.name,
      content: Buffer.from(att.content, 'base64'),
      contentType: 'application/pdf'
    }));
  }

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    return info;
  } catch (error) {
    console.error('Nodemailer Error:', error.message);
    throw error;
  }
};

module.exports = sendEmail;
