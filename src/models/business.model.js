const path = require('path');
const Database = require('better-sqlite3');

const databasePath = process.env.DATABASE_PATH || path.join(__dirname, '..', '..', 'database.sqlite');
const db = new Database(databasePath);

const publicFields = `
  id,
  business_name,
  activity,
  city,
  phone,
  email,
  nif,
  rc,
  profile_photo_url,
  created_at
`;

async function createBusiness(business) {
  const result = db.prepare(
    `
      INSERT INTO businesses (
        business_name,
        activity,
        city,
        phone,
        email,
        nif,
        rc,
        profile_photo_url,
        password
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
  ).run(
    business.business_name,
    business.activity,
    business.city,
    business.phone,
    business.email,
    business.nif || null,
    business.rc || null,
    business.profile_photo_url || null,
    business.password
  );

  return findBusinessById(result.lastInsertRowid);
}

function findBusinessById(id) {
  return db.prepare(`SELECT ${publicFields} FROM businesses WHERE id = ?`).get(id);
}

function findBusinessByEmail(email) {
  return db.prepare('SELECT * FROM businesses WHERE email = ?').get(email);
}

function updateBusinessProfilePhoto(id, profilePhotoUrl) {
  db.prepare(`
    UPDATE businesses
    SET profile_photo_url = ?
    WHERE id = ?
  `).run(profilePhotoUrl, id);

  return findBusinessById(id);
}

function updateBusiness(id, business) {
  const allowedFields = [
    'business_name',
    'activity',
    'city',
    'phone',
    'email',
    'password',
    'profile_photo_url'
  ];
  const fieldsToUpdate = allowedFields.filter((field) => business[field] !== undefined);

  if (fieldsToUpdate.length === 0) {
    return findBusinessById(id);
  }

  const setClause = fieldsToUpdate.map((field) => `${field} = ?`).join(', ');
  const values = fieldsToUpdate.map((field) => business[field]);

  db.prepare(`
    UPDATE businesses
    SET ${setClause}
    WHERE id = ?
  `).run(...values, id);

  return findBusinessById(id);
}

function getBusinessStatistics(id) {
  const summary = db.prepare(`
    SELECT
      COUNT(*) AS total_invoices,
      SUM(CASE WHEN payment_status = 'paye' THEN 1 ELSE 0 END) AS paid_invoices,
      SUM(CASE WHEN payment_status = 'pas_encore' THEN 1 ELSE 0 END) AS unpaid_invoices,
      COALESCE(SUM(total_ttc), 0) AS total_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'paye' THEN total_ttc ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'pas_encore' THEN total_ttc ELSE 0 END), 0) AS unpaid_revenue,
      COUNT(DISTINCT client_id) AS total_clients
    FROM invoices
    WHERE business_id = ?
  `).get(id);

  const monthlyRevenue = db.prepare(`
    SELECT
      strftime('%Y-%m', created_at) AS month,
      COALESCE(SUM(total_ttc), 0) AS total_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'paye' THEN total_ttc ELSE 0 END), 0) AS paid_revenue,
      COALESCE(SUM(CASE WHEN payment_status = 'pas_encore' THEN total_ttc ELSE 0 END), 0) AS unpaid_revenue
    FROM invoices
    WHERE business_id = ?
    GROUP BY strftime('%Y-%m', created_at)
    ORDER BY month ASC
  `).all(id);

  const totalInvoices = Number(summary.total_invoices || 0);
  const paidInvoices = Number(summary.paid_invoices || 0);

  return {
    total_invoices: totalInvoices,
    paid_invoices: paidInvoices,
    unpaid_invoices: Number(summary.unpaid_invoices || 0),
    total_revenue: Number(summary.total_revenue || 0),
    paid_revenue: Number(summary.paid_revenue || 0),
    unpaid_revenue: Number(summary.unpaid_revenue || 0),
    total_clients: Number(summary.total_clients || 0),
    paid_invoices_percentage: totalInvoices === 0
      ? 0
      : Math.round(((paidInvoices / totalInvoices) * 100 + Number.EPSILON) * 100) / 100,
    monthly_revenue: monthlyRevenue.map((row) => ({
      month: row.month,
      total_revenue: Number(row.total_revenue || 0),
      paid_revenue: Number(row.paid_revenue || 0),
      unpaid_revenue: Number(row.unpaid_revenue || 0)
    }))
  };
}

function initDatabase() {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_name TEXT NOT NULL,
      activity TEXT NOT NULL,
      city TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      nif TEXT,
      rc TEXT,
      profile_photo_url TEXT,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  try {
    db.prepare('ALTER TABLE businesses ADD COLUMN profile_photo_url TEXT').run();
  } catch (error) {
    if (!String(error.message).includes('duplicate column name')) {
      throw error;
    }
  }

  try {
    db.prepare('ALTER TABLE businesses ADD COLUMN nif TEXT').run();
  } catch (error) {
    if (!String(error.message).includes('duplicate column name')) {
      throw error;
    }
  }

  try {
    db.prepare('ALTER TABLE businesses ADD COLUMN rc TEXT').run();
  } catch (error) {
    if (!String(error.message).includes('duplicate column name')) {
      throw error;
    }
  }
}

module.exports = {
  db,
  initDatabase,
  createBusiness,
  findBusinessById,
  findBusinessByEmail,
  updateBusinessProfilePhoto,
  updateBusiness,
  getBusinessStatistics
};
