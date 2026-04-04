const Invoice = require('../models/Invoice');
const User = require('../models/User');
const Data = require('../models/Data');
const PDFDocument = require('pdfkit');
const socketIO = require('../utils/socket');

// @desc Get all invoices (admin)
// @route GET /api/invoices
// @access Protected
const getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({})
      .populate('user', 'name email')
      .populate('product', 'name price');

    res.status(200).json(invoices);
  } catch (error) {
    console.error('Fetch invoices error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc Get current user invoices
// @route GET /api/invoices/my
// @access Protected
const getMyInvoices = async (req, res) => {
  try {
    const userId = req.user._id;

    const invoices = await Invoice.find({ user: userId })
      .populate('product', 'name price link')
      .sort({ createdAt: -1 });

    res.status(200).json(invoices);
  } catch (error) {
    console.error('Fetch my invoices error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc Create invoice record
// @route POST /api/invoices
// @access Protected
const createInvoice = async (req, res) => {
  try {
    const { productId, quantity = 1, amount, currency = 'INR', orderId, paymentId, signature, status } = req.body;

    if (!productId || !amount || !orderId || !paymentId || !signature) {
      return res.status(400).json({ message: 'Missing required invoice fields' });
    }

    const product = await Data.findById(productId);
    const user = await User.findById(req.user._id);

    if (!product || !user) {
      return res.status(404).json({ message: 'User or product not found' });
    }

    const invoice = await Invoice.create({
      user: user._id,
      product: product._id,
      productName: product.name,
      quantity,
      amount,
      currency,
      status: status || 'paid',
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: signature,
    });

    res.status(201).json(invoice);
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc Get single invoice by ID
// @route GET /api/invoices/:id
// @access Protected
const getInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`[getInvoiceById] Looking for invoice with ID: ${id}`);
    
    const invoice = await Invoice.findById(id)
      .populate('user', 'name email')
      .populate('product', 'name price description');

    console.log(`[getInvoiceById] Query result:`, invoice);

    if (!invoice) {
      console.log(`[getInvoiceById] Invoice not found with ID: ${id}`);
      return res.status(404).json({ message: `Invoice not found with ID: ${id}` });
    }

    console.log(`[getInvoiceById] Invoice found, returning data`);
    res.status(200).json(invoice);
  } catch (error) {
    console.error('[getInvoiceById] Error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc Download invoice as PDF
const downloadInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('user', 'name email')
      .populate('product', 'name price description');

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Create a new PDF document
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      bufferPages: true,
    });

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice_${invoice._id}.pdf"`);

    // Pipe the PDF to the response
    doc.pipe(res);

    // Add error handler
    doc.on('error', (err) => {
      console.error('PDF generation error:', err);
    });

    // Title
    doc
      .fontSize(24)
      .font('Helvetica-Bold')
      .text('INVOICE', { align: 'center' });

    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Invoice ID: ${invoice._id}`, { align: 'center' })
      .text(`Status: ${invoice.status.toUpperCase()}`, { align: 'center' })
      .moveDown(1);

    // Separator line
    doc.strokeColor('#cccccc').lineWidth(1);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(1);

    // Bill to section
    doc
      .fillColor('black')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('BILL TO:', 40);

    doc
      .fontSize(10)
      .font('Helvetica')
      .text(invoice.user.name || 'N/A', 40)
      .text(`Email: ${invoice.user.email || 'N/A'}`, 40)
      .moveDown(0.5);

    // Invoice details section
    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('INVOICE DETAILS:', 40);

    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Date: ${new Date(invoice.createdAt).toLocaleDateString()}`, 40)
      .text(`Order ID: ${invoice.razorpayOrderId || 'N/A'}`, 40)
      .text(`Payment ID: ${invoice.razorpayPaymentId || 'N/A'}`, 40)
      .moveDown(1);

    // Table header
    const tableTop = doc.y;
    doc
      .rect(40, tableTop, 515, 25)
      .fillAndStroke('rgb(249, 115, 22)', 'rgb(249, 115, 22)');

    doc
      .fillColor('white')
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('Description', 50, tableTop + 6)
      .text('Qty', 380, tableTop + 6)
      .text('Rate', 430, tableTop + 6)
      .text('Amount', 490, tableTop + 6);

    // Calculations
    const totalAmount = invoice.amount;
    const basePrice = Math.round(totalAmount / 1.18);
    const gstAmount = totalAmount - basePrice;

    // Table content
    doc
      .fillColor('black')
      .fontSize(10)
      .font('Helvetica')
      .text(invoice.productName, 50, tableTop + 35)
      .text(String(invoice.quantity), 380, tableTop + 35)
      .text(`${invoice.currency} ${(basePrice / invoice.quantity).toFixed(0)}`, 430, tableTop + 35)
      .text(`${invoice.currency} ${basePrice}`, 490, tableTop + 35);

    doc.moveDown(3);

    // Summary section
    const summaryY = doc.y;
    doc
      .fontSize(10)
      .font('Helvetica');

    doc.text('Subtotal (Base):', 340, summaryY);
    doc.text(`${invoice.currency} ${basePrice}`, 490, summaryY);

    doc.text('GST (18%):', 340, summaryY + 20);
    doc.text(`${invoice.currency} ${gstAmount}`, 490, summaryY + 20);

    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('TOTAL (Inc. GST):', 340, summaryY + 45);
    doc.text(`${invoice.currency} ${totalAmount}`, 490, summaryY + 45);

    doc.moveDown(4);

    // Footer
    const footerY = doc.page.height - 100;
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('rgb(100, 100, 100)')
      .text('Thank you for your business!', 40, footerY, { align: 'center', width: 515 })
      .text('This is a computer-generated invoice.', { align: 'center', width: 515 })
      .text('For support, contact support@datab2b.in', { align: 'center', width: 515 })
      .text(`Generated on ${new Date().toLocaleString()}`, { align: 'center', width: 515 });

    // Finalize PDF
    doc.end();
  } catch (error) {
    console.error('Download invoice error:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: error.message });
    }
  }
};

// @desc Cancel invoice
// @route PUT /api/invoices/:id/cancel
// @access Protected
const cancelInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    // Check if the invoice belongs to the user or if user is admin
    // (Assuming req.user is populated by auth middleware)
    if (invoice.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(401).json({ message: 'Not authorized to cancel this invoice' });
    }

    if (invoice.status === 'canceled') {
      return res.status(400).json({ message: 'Invoice is already canceled' });
    }

    invoice.status = 'canceled';
    await invoice.save();

    // Emit real-time event
    try {
      const io = socketIO.getIO();
      io.emit('invoice_canceled', { 
        userId: invoice.user, 
        invoiceId: invoice._id,
        status: 'canceled' 
      });
      console.log('Real-time event: invoice_canceled emitted');
    } catch (socketError) {
      console.error('Socket notification failed:', socketError.message);
    }

    res.status(200).json({ message: 'Invoice canceled successfully', invoice });
  } catch (error) {
    console.error('Cancel invoice error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getInvoices,
  getMyInvoices,
  getInvoiceById,
  createInvoice,
  downloadInvoice,
  cancelInvoice,
};