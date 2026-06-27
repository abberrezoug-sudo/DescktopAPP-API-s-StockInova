const { db } = require('./business.model');
const { findBusinessById } = require('./business.model');
const { findClientById } = require('./client.model');
const { findProductById } = require('./product.model');

const TVA_RATE = 19;

function initInvoiceTables() {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      business_id INTEGER NOT NULL,
      client_id INTEGER NOT NULL,
      payment_type TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      sale_type TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      delivery_duration TEXT,
      total_ht REAL NOT NULL,
      total_tva REAL NOT NULL,
      total_ttc_before_stamp REAL NOT NULL,
      stamp_rate REAL NOT NULL DEFAULT 0,
      stamp_amount REAL NOT NULL DEFAULT 0,
      total_ttc REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id),
      FOREIGN KEY (client_id) REFERENCES clients(id)
    )
  `).run();

  try {
    db.prepare('ALTER TABLE invoices ADD COLUMN delivery_duration TEXT').run();
  } catch (error) {
    if (!String(error.message).includes('duplicate column name')) {
      throw error;
    }
  }

  db.prepare(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      serial_number TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_ht REAL NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 0,
      tva_rate REAL NOT NULL DEFAULT 19,
      line_total_ht REAL NOT NULL,
      line_tva REAL NOT NULL,
      line_total_ttc REAL NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `).run();
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function getCashStampRate(totalTtc, paymentType) {
  if (paymentType !== 'espece') {
    return 0;
  }

  if (totalTtc > 100000) {
    return 2;
  }

  if (totalTtc >= 30000 && totalTtc <= 70000) {
    return 1.5;
  }

  if (totalTtc > 10000) {
    return 1;
  }

  return 0;
}

function buildInvoiceNumber() {
  const year = new Date().getFullYear();
  const row = db.prepare(`
    SELECT COUNT(*) AS count
    FROM invoices
    WHERE strftime('%Y', created_at) = ?
  `).get(String(year));

  return `FAC-${year}-${String(Number(row.count) + 1).padStart(5, '0')}`;
}

function calculateItems(items) {
  const requestedQuantityByProduct = items.reduce((accumulator, item) => {
    accumulator[item.product_id] = (accumulator[item.product_id] || 0) + item.quantity;
    return accumulator;
  }, {});

  Object.entries(requestedQuantityByProduct).forEach(([productId, quantity]) => {
    const product = findProductById(Number(productId));

    if (!product) {
      const error = new Error(`Product not found: ${productId}`);
      error.statusCode = 404;
      throw error;
    }

    if (product.initial_quantity <= 0) {
      const error = new Error(`Product unavailable: ${product.product_name}`);
      error.statusCode = 400;
      throw error;
    }

    if (product.initial_quantity < quantity) {
      const error = new Error(`Insufficient stock for product: ${product.product_name}`);
      error.statusCode = 400;
      throw error;
    }
  });

  return items.map((item) => {
    const product = findProductById(item.product_id);

    const unitPriceHt = Number(product.unit_price);
    const discountPercent = Number(item.discount_percent || 0);
    const discountedUnitPrice = unitPriceHt * (1 - discountPercent / 100);
    const lineTotalHt = roundMoney(discountedUnitPrice * item.quantity);
    const lineTva = roundMoney(lineTotalHt * (TVA_RATE / 100));
    const lineTotalTtc = roundMoney(lineTotalHt + lineTva);

    return {
      product_id: product.id,
      product_name: product.product_name,
      serial_number: product.serial_number,
      quantity: item.quantity,
      unit_price_ht: unitPriceHt,
      discount_percent: discountPercent,
      tva_rate: TVA_RATE,
      line_total_ht: lineTotalHt,
      line_tva: lineTva,
      line_total_ttc: lineTotalTtc
    };
  });
}

function calculateInvoice(items, paymentType) {
  const totalHt = roundMoney(items.reduce((sum, item) => sum + item.line_total_ht, 0));
  const totalTva = roundMoney(items.reduce((sum, item) => sum + item.line_tva, 0));
  const totalTtcBeforeStamp = roundMoney(totalHt + totalTva);
  const stampRate = getCashStampRate(totalTtcBeforeStamp, paymentType);
  const stampAmount = roundMoney(totalTtcBeforeStamp * (stampRate / 100));

  return {
    total_ht: totalHt,
    total_tva: totalTva,
    total_ttc_before_stamp: totalTtcBeforeStamp,
    stamp_rate: stampRate,
    stamp_amount: stampAmount,
    total_ttc: roundMoney(totalTtcBeforeStamp + stampAmount)
  };
}

function createInvoice(invoice) {
  const transaction = db.transaction(() => {
    const business = findBusinessById(invoice.business_id);
    const client = findClientById(invoice.client_id);

    if (!business) {
      const error = new Error('Business not found');
      error.statusCode = 404;
      throw error;
    }

    if (!client) {
      const error = new Error('Client not found');
      error.statusCode = 404;
      throw error;
    }

    const calculatedItems = calculateItems(invoice.items);
    const totals = calculateInvoice(calculatedItems, invoice.payment_type);
    const invoiceNumber = buildInvoiceNumber();

    const result = db.prepare(`
      INSERT INTO invoices (
        invoice_number,
        business_id,
        client_id,
        payment_type,
        payment_status,
        sale_type,
        delivery_status,
        delivery_duration,
        total_ht,
        total_tva,
        total_ttc_before_stamp,
        stamp_rate,
        stamp_amount,
        total_ttc
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      invoiceNumber,
      invoice.business_id,
      invoice.client_id,
      invoice.payment_type,
      invoice.payment_status,
      invoice.sale_type,
      invoice.delivery_status,
      invoice.delivery_duration,
      totals.total_ht,
      totals.total_tva,
      totals.total_ttc_before_stamp,
      totals.stamp_rate,
      totals.stamp_amount,
      totals.total_ttc
    );

    const invoiceId = result.lastInsertRowid;
    const insertItem = db.prepare(`
      INSERT INTO invoice_items (
        invoice_id,
        product_id,
        product_name,
        serial_number,
        quantity,
        unit_price_ht,
        discount_percent,
        tva_rate,
        line_total_ht,
        line_tva,
        line_total_ttc
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const decreaseStock = db.prepare(`
      UPDATE products
      SET initial_quantity = initial_quantity - ?
      WHERE id = ?
    `);

    calculatedItems.forEach((item) => {
      insertItem.run(
        invoiceId,
        item.product_id,
        item.product_name,
        item.serial_number,
        item.quantity,
        item.unit_price_ht,
        item.discount_percent,
        item.tva_rate,
        item.line_total_ht,
        item.line_tva,
        item.line_total_ttc
      );
      decreaseStock.run(item.quantity, item.product_id);
    });

    return findInvoiceById(invoiceId);
  });

  return transaction();
}

function hydrateInvoice(invoice) {
  if (!invoice) {
    return null;
  }

  const business = findBusinessById(invoice.business_id);
  const client = findClientById(invoice.client_id);
  const items = db.prepare(`
    SELECT *
    FROM invoice_items
    WHERE invoice_id = ?
    ORDER BY id ASC
  `).all(invoice.id);

  return {
    ...invoice,
    user_profile_photo_url: business ? business.profile_photo_url : null,
    business,
    client,
    items
  };
}

function findInvoiceById(id) {
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  return hydrateInvoice(invoice);
}

function getAllInvoices() {
  return db.prepare('SELECT * FROM invoices ORDER BY id DESC')
    .all()
    .map(hydrateInvoice);
}

module.exports = {
  initInvoiceTables,
  createInvoice,
  findInvoiceById,
  getAllInvoices,
  getCashStampRate
};
