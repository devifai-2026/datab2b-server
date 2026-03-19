const express = require('express');
const router = express.Router();
const { getInvoices, getMyInvoices, getInvoiceById, createInvoice, downloadInvoice, cancelInvoice } = require('../controllers/invoiceController');
const { protect } = require('../middleware/authMiddleware');

// Debug middleware
router.use((req, res, next) => {
  console.log(`Invoice route hit: ${req.method} ${req.path} | Full URL: ${req.originalUrl}`);
  next();
});

router.get('/', protect, getInvoices);
router.post('/', protect, createInvoice);
router.get('/my', protect, getMyInvoices);
router.get('/:id/download', protect, downloadInvoice);
router.put('/:id/cancel', protect, cancelInvoice);
router.get('/:id', protect, getInvoiceById);

module.exports = router;