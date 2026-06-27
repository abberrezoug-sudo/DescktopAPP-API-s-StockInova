const { db } = require('./business.model');

function initClientTable() {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      nif TEXT,
      rc TEXT,
      telephone TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      art TEXT,
      adresse_facturation TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  try {
    db.prepare('ALTER TABLE clients ADD COLUMN rc TEXT').run();
  } catch (error) {
    if (!String(error.message).includes('duplicate column name')) {
      throw error;
    }
  }
}

function createClient(client) {
  const result = db.prepare(
    `
      INSERT INTO clients (
        nom,
        prenom,
        nif,
        rc,
        telephone,
        email,
        art,
        adresse_facturation
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `
  ).run(
    client.nom,
    client.prenom,
    client.nif || null,
    client.rc || null,
    client.telephone,
    client.email,
    client.art || null,
    client.adresse_facturation
  );

  return findClientById(result.lastInsertRowid);
}

function findClientById(id) {
  return db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
}

function findClientByEmail(email) {
  return db.prepare('SELECT * FROM clients WHERE email = ?').get(email);
}

function findClientByNif(nif) {
  return db.prepare('SELECT * FROM clients WHERE nif = ?').get(nif);
}

function findClientByArt(art) {
  return db.prepare('SELECT * FROM clients WHERE art = ?').get(art);
}

function findClientByRc(rc) {
  return db.prepare('SELECT * FROM clients WHERE rc = ?').get(rc);
}

function getAllClients() {
  return db.prepare('SELECT * FROM clients ORDER BY id DESC').all();
}

function searchClients(query) {
  const searchValue = `%${String(query).trim()}%`;

  return db.prepare(`
    SELECT *
    FROM clients
    WHERE nom LIKE ?
      OR prenom LIKE ?
      OR nif LIKE ?
      OR rc LIKE ?
      OR telephone LIKE ?
      OR email LIKE ?
      OR art LIKE ?
      OR adresse_facturation LIKE ?
    ORDER BY id DESC
  `).all(
    searchValue,
    searchValue,
    searchValue,
    searchValue,
    searchValue,
    searchValue,
    searchValue,
    searchValue
  );
}

function updateClient(id, client) {
  db.prepare(`
    UPDATE clients
    SET
      nom = COALESCE(?, nom),
      prenom = COALESCE(?, prenom),
      nif = COALESCE(?, nif),
      rc = COALESCE(?, rc),
      telephone = COALESCE(?, telephone),
      email = COALESCE(?, email),
      art = COALESCE(?, art),
      adresse_facturation = COALESCE(?, adresse_facturation)
    WHERE id = ?
  `).run(
    client.nom,
    client.prenom,
    client.nif,
    client.rc,
    client.telephone,
    client.email,
    client.art,
    client.adresse_facturation,
    id
  );

  return findClientById(id);
}

function deleteClient(id) {
  return db.prepare('DELETE FROM clients WHERE id = ?').run(id);
}

module.exports = {
  initClientTable,
  createClient,
  findClientById,
  findClientByEmail,
  findClientByNif,
  findClientByArt,
  findClientByRc,
  getAllClients,
  searchClients,
  updateClient,
  deleteClient
};
