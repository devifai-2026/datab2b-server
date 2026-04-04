const sendEmail = require('../utils/sendEmail');

// @desc    Send contact email
// @route   POST /api/contact
// @access  Public
const sendContactEmail = async (req, res) => {
  try {
    const { firstName, lastName, email, service, message } = req.body;

    const subjectLine = service 
      ? `New Inquiry from ${firstName} ${lastName} - ${service}`
      : `New General Inquiry from ${firstName} ${lastName}`;

    const emailOptions = {
      email: process.env.CONTACT_RECEIVER_EMAIL || process.env.SMTP_USER,
      subject: subjectLine,
      message: `
        Name: ${firstName} ${lastName}
        Email: ${email}
        ${service ? `Service: ${service}` : ''}
        Message: ${message}
      `,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          <h2 style="color: #333;">New Contact Form Submission</h2>
          <p><strong>Name:</strong> ${firstName} ${lastName}</p>
          <p><strong>Email:</strong> ${email}</p>
          ${service ? `<p><strong>Service Interest:</strong> ${service}</p>` : ''}
          <p><strong>Message:</strong></p>
          <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; border-left: 4px solid #4F46E5;">
            ${message}
          </div>
        </div>
      `,
    };

    await sendEmail(emailOptions);

    res.status(200).json({
      success: true,
      message: 'Message sent successfully',
    });
  } catch (error) {
    console.error('Contact Email Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
    });
  }
};

module.exports = {
  sendContactEmail,
};
