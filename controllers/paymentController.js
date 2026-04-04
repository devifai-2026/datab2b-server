const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const socketIO = require('../utils/socket');
const Invoice = require('../models/Invoice');
const User = require('../models/User');
const Data = require('../models/Data');
const sendEmail = require('../utils/sendEmail');
const PDFDocument = require('pdfkit');

/**
 * @desc Create a new order
 * @route POST /api/payment/order
 */
exports.createOrder = async (req, res) => {
  try {
    const { amount, currency = 'INR', receipt } = req.body;

    if (!amount) {
      return res.status(400).json({ success: false, message: 'Amount is required' });
    }

    const options = {
      amount: amount * 100, // amount in the smallest currency unit (paise for INR)
      currency,
      receipt: receipt || `receipt_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error('Razorpay order creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create Razorpay order',
      error: error.message,
    });
  }
};

/**
 * @desc Internal helper to generate invoice PDF
 */
const generateInvoicePDF = async (invoice, user, productLink) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    let chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks).toString('base64')));
    doc.on('error', reject);

    // --- Header / Logo ---
    doc.fillColor('#f97316').fontSize(24).text('DataB2B', 50, 50, { characterSpacing: 1 });
    doc.fillColor('#4b5563').fontSize(10).text('Precision Data for Strategic Growth', 50, 80);
    
    doc.fillColor('#111827').fontSize(20).text('INVOICE', 400, 50, { align: 'right' });
    doc.fontSize(10).text(`#ORD-${invoice._id.toString().slice(-6).toUpperCase()}`, 400, 75, { align: 'right' });
    
    doc.strokeColor('#e5e7eb').lineWidth(1).moveTo(50, 110).lineTo(550, 110).stroke();

    // --- Billing Details ---
    doc.fillColor('#374151').fontSize(12).text('Bill To:', 50, 140);
    doc.fillColor('#111827').fontSize(11).text(user.name || 'Valued Customer', 50, 160);
    doc.fillColor('#6b7280').fontSize(10).text(user.email, 50, 175);
    if (user.company) doc.text(user.company, 50, 190);

    // --- Invoice Meta ---
    doc.fillColor('#374151').fontSize(11).text('Date:', 350, 140);
    doc.fillColor('#111827').fontSize(11).text(new Date(invoice.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), 420, 140);
    
    doc.fillColor('#374151').fontSize(11).text('Status:', 350, 160);
    doc.fillColor('#059669').fontSize(11).text('PAID', 420, 160);

    // --- Table Header ---
    doc.rect(50, 230, 500, 25).fill('#f9fafb');
    doc.fillColor('#4b5563').fontSize(10).text('Description', 60, 240);
    doc.text('Qty', 300, 240);
    doc.text('Unit Price', 380, 240);
    doc.text('Amount', 480, 240, { align: 'right' });

    // --- Table Row ---
    doc.fillColor('#111827').fontSize(10).text(invoice.productName, 60, 270);
    doc.text(invoice.quantity.toString(), 300, 270);
    doc.text(`INR ${invoice.amount}`, 380, 270);
    doc.text(`INR ${invoice.amount}`, 480, 270, { align: 'right' });
    
    doc.strokeColor('#f3f4f6').lineWidth(1).moveTo(50, 290).lineTo(550, 290).stroke();

    // --- Totals ---
    const basePrice = Math.round(invoice.amount / 1.18);
    const gst = invoice.amount - basePrice;
    
    doc.fillColor('#4b5563').fontSize(10).text('Subtotal:', 350, 320, { align: 'right' });
    doc.fillColor('#111827').text(`INR ${basePrice}`, 500, 320, { align: 'right' });
    
    doc.fillColor('#4b5563').text('GST (18%):', 350, 340, { align: 'right' });
    doc.fillColor('#111827').text(`INR ${gst}`, 500, 340, { align: 'right' });
    
    doc.rect(350, 360, 200, 30).fill('#f97316');
    doc.fillColor('#ffffff').fontSize(12).text('Total Amount:', 360, 370);
    doc.fontSize(12).text(`INR ${invoice.amount}`, 500, 370, { align: 'right' });

    // --- Download Access Section ---
    doc.fillColor('#111827').fontSize(12).text('Access Your Dataset', 50, 430);
    doc.fillColor('#4b5563').fontSize(10).text('Click the link below or copy-paste it into your browser to download your purchased data:', 50, 450);
    
    doc.fillColor('#f97316').fontSize(10).text(productLink || 'N/A', 50, 470, { underline: true, link: productLink });

    // --- Thank you Note ---
    doc.fillColor('#374151').fontSize(12).text('Thank You!', 50, 520);
    doc.fillColor('#6b7280').fontSize(10).text('We appreciate your business. Your purchase helps us continue providing the most accurate B2B data in India. If you have any questions, please reach out to support@datab2b.in.', 50, 540, { width: 500, lineGap: 3 });

    // --- Footer ---
    doc.fillColor('#9ca3af').fontSize(8).text('This is a computer-generated document. No signature required. Validated by Razorpay Secure Payments.', 50, 750, { align: 'center' });
    
    doc.end();
  });
};

/**
 * @desc Verify payment signature
 * @route POST /api/payment/verify
 */
exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId, productId, productName, amount, currency = 'INR', quantity = 1 } = req.body;

    console.log('[PAYMENT] Starting verification for order:', razorpay_order_id);
    console.log('[PAYMENT] Received data:', { userId, productId, productName, amount });

    const body = razorpay_order_id + '|' + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    if (expectedSignature === razorpay_signature) {
      console.log('[PAYMENT] Signature verified successfully!');
      
      // Payment is verified
      const invoiceData = {};

      // Determine the user ID to use (body or authenticated session)
      const finalUserId = userId || (req.user && req.user._id);
      
      console.log('[PAYMENT] Final User ID determined:', finalUserId);
      if (!finalUserId) {
        console.warn('[PAYMENT] No user ID found in request body or auth token. Proceeding to send 200 but no invoice/email will be triggered.');
      } else {
        try {
          // Attempt to find user and product in the database
          console.log('[PAYMENT] Fetching User and Product records...');
          const [user, product] = await Promise.all([
            User.findById(finalUserId),
            Data.findById(productId)
          ]);

          if (!user) console.warn('[PAYMENT] User NOT found in database for ID:', finalUserId);
          if (!product) console.warn('[PAYMENT] Product NOT found in database for ID:', productId);

          if (user && product) {
            console.log('[PAYMENT] Both User and Product found. Valid User Email:', user.email);
            
            // Create the official invoice record
            const invoice = await Invoice.create({
              user: user._id,
              product: product._id,
              productName: productName || product.name,
              quantity,
              amount,
              currency,
              status: 'paid',
              razorpayOrderId: razorpay_order_id,
              razorpayPaymentId: razorpay_payment_id,
              razorpaySignature: razorpay_signature,
            });

            console.log('[PAYMENT] Invoice record created in DB. ID:', invoice._id);
            invoiceData.invoiceId = invoice._id;

            // Prepare Email Content
            const productLink = product.link || 'https://datab2b.in/my-data';
            console.log('[PAYMENT] Generating PDF and sending notification email...');
            
            const pdfBase64 = await generateInvoicePDF(invoice, user, productLink);

            // Execute the email sending process
            try {
              const emailResult = await sendEmail({
                email: user.email,
                toName: user.name,
                subject: `Order Confirmation & Invoice - ${invoice.productName}`,
                message: `Hello ${user.name}, thank you for your purchase of ${invoice.productName}. Your download link: ${productLink}`,
                html: `
                  <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; border: 1px solid #f3f4f6; border-radius: 24px; background-color: #ffffff; color: #1f2937;">
                    <div style="text-align: center; margin-bottom: 30px;">
                      <div style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #f97316 0%, #fb923c 100%); border-radius: 16px; color: #fff; font-weight: 800; font-size: 20px; letter-spacing: -0.5px;">DataB2B</div>
                    </div>
                    
                    <h1 style="color: #111827; font-size: 26px; font-weight: 800; margin-bottom: 16px; text-align: center;">Thank You for Your Order! 🎉</h1>
                    
                    <p style="font-size: 16px; line-height: 1.6; color: #4b5563; text-align: center; margin-bottom: 32px;">
                      Hello <strong>${user.name}</strong>, we've successfully processed your payment. Your high-precision dataset is now ready for use.
                    </p>
                    
                    <div style="background-color: #f9fafb; border: 2px dashed #e5e7eb; border-radius: 20px; padding: 32px; text-align: center; margin-bottom: 32px;">
                      <h3 style="margin-top: 0; color: #111827; font-size: 18px; font-weight: 700;">🚀 Your Dataset is Ready</h3>
                      <p style="color: #6b7280; font-size: 14px; margin-bottom: 24px;">Click the button below to download <strong>${invoice.productName}</strong> instantly.</p>
                      
                      <a href="${productLink}" style="display: inline-block; background-color: #f97316; color: #ffffff; padding: 16px 40px; text-decoration: none; border-radius: 14px; font-weight: 800; font-size: 16px; box-shadow: 0 4px 12px rgba(249, 115, 22, 0.2); transition: all 0.2s ease;">
                        DOWNLOAD DATASET NOW
                      </a>
                      
                      <p style="color: #9ca3af; font-size: 11px; margin-top: 24px;">
                        The link is secure and unique to your account. Do not share this email.
                      </p>
                    </div>

                    <div style="margin-bottom: 32px;">
                      <h4 style="font-size: 14px; font-weight: 700; color: #374151; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Order Summary</h4>
                      <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                          <td style="padding: 12px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px;">Product</td>
                          <td style="padding: 12px 0; border-bottom: 1px solid #f3f4f6; color: #111827; font-size: 14px; font-weight: 600; text-align: right;">${invoice.productName}</td>
                        </tr>
                        <tr>
                          <td style="padding: 12px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280; font-size: 14px;">Amount Paid</td>
                          <td style="padding: 12px 0; border-bottom: 1px solid #f3f4f6; color: #111827; font-size: 14px; font-weight: 600; text-align: right;">INR ${invoice.amount}</td>
                        </tr>
                        <tr>
                          <td style="padding: 12px 0; color: #6b7280; font-size: 14px;">Invoice Number</td>
                          <td style="padding: 12px 0; color: #111827; font-size: 14px; font-weight: 600; text-align: right;">#ORD-${invoice._id.toString().slice(-6).toUpperCase()}</td>
                        </tr>
                      </table>
                    </div>

                    <div style="background-color: #fff7ed; padding: 20px; border-radius: 16px; margin-bottom: 32px; border: 1px solid #ffedd5;">
                      <p style="color: #9a3412; font-size: 13px; margin: 0; display: flex; align-items: center;">
                        <span style="font-size: 20px; margin-right: 10px;">📎</span> 
                        <strong>Official Receipt Attached:</strong> We have attached your GST-compliant bill PDF to this email for your records.
                      </p>
                    </div>

                    <p style="color: #6b7280; font-size: 14px; line-height: 1.6; text-align: center;">
                      Need assistance or have custom data requirements? <br>
                      Just reply to this email or visit our <a href="https://datab2b.in/support" style="color: #f97316; font-weight: 600; text-decoration: none;">Support Center</a>.
                    </p>
                    
                    <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 32px 0;">
                    
                    <div style="text-align: center;">
                      <p style="color: #9ca3af; font-size: 12px; margin-bottom: 4px;">&copy; 2026 DataB2B. All rights reserved.</p>
                      <p style="color: #cbd5e1; font-size: 11px;">Precision Data · Strategic Growth · Verified Leads</p>
                    </div>
                  </div>
                `,
                attachments: [
                  {
                    content: pdfBase64,
                    name: `Invoice_${invoice._id.toString().slice(-6).toUpperCase()}.pdf`
                  }
                ]
              });
              console.log('[PAYMENT] Email notification process finished successfully!');
              console.log('[PAYMENT] Email result ID:', emailResult?.messageId);
            } catch (emailError) {
              console.error('[PAYMENT ERROR] Email sending failed:', emailError.message);
              console.error('[PAYMENT ERROR] Full SMTP Error:', emailError);
            }

            // Emit real-time event via socket
            try {
              const io = socketIO.getIO();
              if (io) {
                io.emit('new_purchased', { 
                  userId: user._id, 
                  invoiceId: invoice._id,
                  productName: productName || product.name 
                });
                console.log('[PAYMENT] Broadcasted purchase event via Socket.IO');
              }
            } catch (socketError) {
              console.warn('[PAYMENT] Socket notification skipped:', socketError.message);
            }
          } else {
            console.warn('[PAYMENT] Skipping email/invoice creation because User or Product records are missing from DB.');
          }
        } catch (dbError) {
          console.error('[PAYMENT ERROR] Database operation failed during payment logic:', dbError.message);
          console.error('[PAYMENT ERROR] DB Error Stack:', dbError.stack);
        }
      }

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        ...invoiceData,
      });
    } else {
      console.error('[PAYMENT ERROR] HMAC signature mismatch. Verification failed.');
      res.status(400).json({
        success: false,
        message: 'Invalid signature, payment verification failed',
      });
    }
  } catch (error) {
    console.error('[PAYMENT ERROR] Razorpay verification root catch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify payment',
      error: error.message,
    });
  }
};

