const express = require('express');

const invoiceController = require('../controllers/invoice.controller');

const router = express.Router();

router.post('/addInvoice', invoiceController.addInvoice);
router.get('/getAllInvoices', invoiceController.getAllInvoices);
router.get('/:id', invoiceController.getInvoiceById);

module.exports = router;
