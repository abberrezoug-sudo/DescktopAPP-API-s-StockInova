const { db } = require('./business.model');

function initProductTable() {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      serial_number TEXT NOT NULL UNIQUE,
      unit_price REAL NOT NULL,
      initial_quantity INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

function createProduct(product) {
  const result = db.prepare(
    `
      INSERT INTO products (
        product_name,
        serial_number,
        unit_price,
        initial_quantity
      )
      VALUES (?, ?, ?, ?)
    `
  ).run(
    product.product_name,
    product.serial_number,
    product.unit_price,
    product.initial_quantity
  );

  return findProductById(result.lastInsertRowid);
}

function findProductById(id) {
  return db.prepare('SELECT * FROM products WHERE id = ?').get(id);
}

function findProductBySerialNumber(serialNumber) {
  return db.prepare('SELECT * FROM products WHERE serial_number = ?').get(serialNumber);
}

function getAllProducts() {
  return db.prepare('SELECT * FROM products ORDER BY id DESC').all();
}

function searchProducts(query) {
  const searchValue = `%${String(query).trim()}%`;

  return db.prepare(`
    SELECT *
    FROM products
    WHERE product_name LIKE ?
      OR serial_number LIKE ?
      OR CAST(unit_price AS TEXT) LIKE ?
      OR CAST(initial_quantity AS TEXT) LIKE ?
    ORDER BY id DESC
  `).all(searchValue, searchValue, searchValue, searchValue);
}

function updateProduct(id, product) {
  db.prepare(`
    UPDATE products
    SET
      product_name = COALESCE(?, product_name),
      serial_number = COALESCE(?, serial_number),
      unit_price = COALESCE(?, unit_price),
      initial_quantity = COALESCE(?, initial_quantity)
    WHERE id = ?
  `).run(
    product.product_name,
    product.serial_number,
    product.unit_price,
    product.initial_quantity,
    id
  );

  return findProductById(id);
}

function deleteProduct(id) {
  return db.prepare('DELETE FROM products WHERE id = ?').run(id);
}

module.exports = {
  initProductTable,
  createProduct,
  findProductById,
  findProductBySerialNumber,
  getAllProducts,
  searchProducts,
  updateProduct,
  deleteProduct
};
