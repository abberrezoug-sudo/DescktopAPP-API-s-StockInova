const Invoice = require('../models/invoice.model');

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function normalizeChoice(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizePaymentType(value) {
  const paymentType = normalizeChoice(value);
  const aliases = {
    tpe: 'tpe',
    cheque: 'cheque',
    chq: 'cheque',
    espece: 'espece',
    cash: 'espece',
    espace: 'espece'
  };

  return aliases[paymentType] || paymentType;
}

function normalizeSaleType(value) {
  const saleType = normalizeChoice(value);
  const aliases = {
    normal: 'normale',
    normale: 'normale',
    commande: 'commande'
  };

  return aliases[saleType] || saleType;
}

function normalizeDeliveryStatus(value) {
  const deliveryStatus = normalizeChoice(value);
  const aliases = {
    livraison: 'livraison',
    livre: 'livraison',
    enlevement: 'enlevement'
  };

  return aliases[deliveryStatus] || deliveryStatus;
}

function normalizePaymentStatus(value) {
  const paymentStatus = normalizeChoice(value);
  const aliases = {
    paye: 'paye',
    payee: 'paye',
    paid: 'paye',
    pas_encore: 'pas_encore',
    pasencore: 'pas_encore',
    non_paye: 'pas_encore',
    unpaid: 'pas_encore',
    attente: 'pas_encore'
  };

  return aliases[paymentStatus] || paymentStatus;
}

function validateInvoiceBody(body) {
  const businessId = Number(body.business_id);
  const clientId = Number(body.client_id);

  if (!Number.isInteger(businessId) || businessId <= 0) {
    throw createError(400, 'business_id is required and must be a valid id');
  }

  if (!Number.isInteger(clientId) || clientId <= 0) {
    throw createError(400, 'client_id is required and must be a valid id');
  }

  const paymentType = normalizePaymentType(body.payment_type);
  const saleType = normalizeSaleType(body.sale_type);
  const paymentStatus = normalizePaymentStatus(body.payment_status);

  if (!['tpe', 'cheque', 'espece'].includes(paymentType)) {
    throw createError(400, 'payment_type must be one of: tpe, cheque, espece');
  }

  if (!['normale', 'commande'].includes(saleType)) {
    throw createError(400, 'sale_type must be one of: normale, commande');
  }

  if (!['paye', 'pas_encore'].includes(paymentStatus)) {
    throw createError(400, 'payment_status must be one of: paye, pas_encore');
  }

  const deliveryStatus = saleType === 'normale'
    ? 'enlevement'
    : normalizeDeliveryStatus(body.delivery_status);

  if (!['livraison', 'enlevement'].includes(deliveryStatus)) {
    throw createError(400, 'delivery_status must be one of: livraison, enlevement');
  }

  const deliveryDuration = deliveryStatus === 'livraison'
    ? String(body.delivery_duration || '').trim()
    : null;

  if (deliveryStatus === 'livraison' && !deliveryDuration) {
    throw createError(400, 'delivery_duration is required when delivery_status is livraison');
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw createError(400, 'items must contain at least one product');
  }

  const items = body.items.map((item, index) => {
    const productId = Number(item.product_id);
    const quantity = Number(item.quantity);
    const discountPercent = isEmpty(item.discount_percent)
      ? 0
      : Number(item.discount_percent);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw createError(400, `items[${index}].product_id must be a valid id`);
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw createError(400, `items[${index}].quantity must be a positive integer`);
    }

    if (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      throw createError(400, `items[${index}].discount_percent must be between 0 and 100`);
    }

    return {
      product_id: productId,
      quantity,
      discount_percent: discountPercent
    };
  });

  return {
    business_id: businessId,
    client_id: clientId,
    payment_type: paymentType,
    payment_status: paymentStatus,
    sale_type: saleType,
    delivery_status: deliveryStatus,
    delivery_duration: deliveryDuration,
    items
  };
}

function getInvoiceId(req) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw createError(400, 'Invalid invoice id');
  }

  return id;
}

function buildPublicUrl(req, value) {
  if (!value) {
    return null;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `${req.protocol}://${req.get('host')}${value}`;
}

function formatInvoice(req, invoice) {
  if (!invoice) {
    return invoice;
  }

  const profilePhotoUrl = invoice.user_profile_photo_url
    || (invoice.business ? invoice.business.profile_photo_url : null);

  return {
    ...invoice,
    user_profile_photo_url: profilePhotoUrl,
    user_profile_photo_full_url: buildPublicUrl(req, profilePhotoUrl),
    business: invoice.business
      ? {
          ...invoice.business,
          profile_photo_full_url: buildPublicUrl(req, invoice.business.profile_photo_url)
        }
      : null
  };
}

async function addInvoice(req, res, next) {
  try {
    const invoiceData = validateInvoiceBody(req.body);
    const invoice = Invoice.createInvoice(invoiceData);

    res.status(201).json({
      message: 'Invoice created successfully',
      data: formatInvoice(req, invoice)
    });
  } catch (error) {
    next(error);
  }
}

async function getAllInvoices(req, res, next) {
  try {
    const invoices = Invoice.getAllInvoices();

    res.json({
      message: 'Invoices fetched successfully',
      data: invoices.map((invoice) => formatInvoice(req, invoice))
    });
  } catch (error) {
    next(error);
  }
}

async function getInvoiceById(req, res, next) {
  try {
    const id = getInvoiceId(req);
    const invoice = Invoice.findInvoiceById(id);

    if (!invoice) {
      throw createError(404, 'Invoice not found');
    }

    res.json({
      message: 'Invoice fetched successfully',
      data: formatInvoice(req, invoice)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  addInvoice,
  getAllInvoices,
  getInvoiceById
};
