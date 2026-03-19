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
 * @desc Verify payment signature
 * @route POST /api/payment/verify
 */
exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId, productId, productName, amount, currency = 'INR', quantity = 1 } = req.body;

    const body = razorpay_order_id + '|' + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    if (expectedSignature === razorpay_signature) {
      // Payment is verified
      const invoiceData = {};

      // Create invoice record if enough details provided
      if (userId || productId || amount) {
        try {
          // Use userId from request body first, then from authenticated user
          const finalUserId = userId || (req.user && req.user._id);
          
          console.log('Creating invoice with:', { finalUserId, productId, productName, amount });

          if (finalUserId && productId && amount) {
            const user = await User.findById(finalUserId);
            const product = await Data.findById(productId);

            console.log('User found:', !!user, 'Product found:', !!product);

            if (user && product) {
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

              console.log('Invoice created successfully:', invoice._id);
              invoiceData.invoiceId = invoice._id;

              // Emit real-time event
              try {
                const io = socketIO.getIO();
                io.emit('new_purchased', { 
                  userId: user._id, 
                  invoiceId: invoice._id,
                  productName: productName || product.name 
                });
                console.log('Real-time event: new_purchased emitted');
              } catch (socketError) {
                console.error('Socket notification failed:', socketError.message);
              }
            } else {
              console.warn('User or Product not found during invoice creation');
            }
          } else {
            console.warn('Missing required invoice creation data:', { finalUserId, productId, amount });
          }
        } catch (invoiceError) {
          console.error('Invoice creation failed:', invoiceError.message);
          console.error('Stack:', invoiceError.stack);
        }
      } else {
        console.warn('No invoice data provided');
      }

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully',
        ...invoiceData,
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Invalid signature, payment verification failed',
      });
    }
  } catch (error) {
    console.error('Razorpay verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify payment',
      error: error.message,
    });
  }
};
