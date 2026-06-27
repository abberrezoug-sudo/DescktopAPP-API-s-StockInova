const Client = require('../models/client.model');

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validateClientBody(body) {
  const requiredFields = ['nom', 'prenom', 'telephone', 'email', 'adresse_facturation'];
  const missingFields = requiredFields.filter((field) => isEmpty(body[field]));

  if (missingFields.length > 0) {
    throw createError(400, `Missing required fields: ${missingFields.join(', ')}`);
  }

  if (!validateEmail(body.email)) {
    throw createError(400, 'Invalid email format');
  }

  return {
    nom: String(body.nom).trim(),
    prenom: String(body.prenom).trim(),
    nif: isEmpty(body.nif) ? null : String(body.nif).trim(),
    rc: isEmpty(body.rc) ? null : String(body.rc).trim(),
    telephone: String(body.telephone).trim(),
    email: normalizeEmail(body.email),
    art: isEmpty(body.art) ? null : String(body.art).trim(),
    adresse_facturation: String(body.adresse_facturation).trim()
  };
}

function validateClientUpdateBody(body) {
  const allowedFields = ['nom', 'prenom', 'nif', 'rc', 'telephone', 'email', 'art', 'adresse_facturation'];
  const hasAtLeastOneField = allowedFields.some((field) => !isEmpty(body[field]));

  if (!hasAtLeastOneField) {
    throw createError(400, 'At least one client field is required');
  }

  const clientData = {
    nom: undefined,
    prenom: undefined,
    nif: undefined,
    rc: undefined,
    telephone: undefined,
    email: undefined,
    art: undefined,
    adresse_facturation: undefined
  };

  if (!isEmpty(body.nom)) clientData.nom = String(body.nom).trim();
  if (!isEmpty(body.prenom)) clientData.prenom = String(body.prenom).trim();
  if (!isEmpty(body.nif)) clientData.nif = String(body.nif).trim();
  if (!isEmpty(body.rc)) clientData.rc = String(body.rc).trim();
  if (!isEmpty(body.telephone)) clientData.telephone = String(body.telephone).trim();
  if (!isEmpty(body.art)) clientData.art = String(body.art).trim();
  if (!isEmpty(body.adresse_facturation)) {
    clientData.adresse_facturation = String(body.adresse_facturation).trim();
  }

  if (!isEmpty(body.email)) {
    if (!validateEmail(body.email)) {
      throw createError(400, 'Invalid email format');
    }

    clientData.email = normalizeEmail(body.email);
  }

  return clientData;
}

function getClientId(req) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw createError(400, 'Invalid client id');
  }

  return id;
}

function validateUniqueClientFields(clientData, clientId = null) {
  const checks = [
    {
      value: clientData.email,
      find: Client.findClientByEmail,
      message: 'Email already exists'
    },
    {
      value: clientData.nif,
      find: Client.findClientByNif,
      message: 'NIF already exists'
    },
    {
      value: clientData.art,
      find: Client.findClientByArt,
      message: 'ART already exists'
    },
    {
      value: clientData.rc,
      find: Client.findClientByRc,
      message: 'RC already exists'
    }
  ];

  checks.forEach((check) => {
    if (!check.value) {
      return;
    }

    const existingClient = check.find(check.value);

    if (existingClient && existingClient.id !== clientId) {
      throw createError(409, check.message);
    }
  });
}

async function addClient(req, res, next) {
  try {
    const clientData = validateClientBody(req.body);
    validateUniqueClientFields(clientData);

    const client = Client.createClient(clientData);

    res.status(201).json({
      message: 'Client created successfully',
      data: client
    });
  } catch (error) {
    next(error);
  }
}

async function getAllClients(req, res, next) {
  try {
    const clients = Client.getAllClients();

    res.json({
      message: 'Clients fetched successfully',
      data: clients
    });
  } catch (error) {
    next(error);
  }
}

async function searchClients(req, res, next) {
  try {
    const query = String(req.query.q || '').trim();

    if (!query) {
      throw createError(400, 'Search query is required');
    }

    const clients = Client.searchClients(query);

    res.json({
      message: 'Clients search successfully',
      data: clients
    });
  } catch (error) {
    next(error);
  }
}

async function updateClient(req, res, next) {
  try {
    const id = getClientId(req);
    const existingClient = Client.findClientById(id);

    if (!existingClient) {
      throw createError(404, 'Client not found');
    }

    const clientData = validateClientUpdateBody(req.body);
    validateUniqueClientFields(clientData, id);

    const client = Client.updateClient(id, clientData);

    res.json({
      message: 'Client updated successfully',
      data: client
    });
  } catch (error) {
    next(error);
  }
}

async function deleteClient(req, res, next) {
  try {
    const id = getClientId(req);
    const existingClient = Client.findClientById(id);

    if (!existingClient) {
      throw createError(404, 'Client not found');
    }

    Client.deleteClient(id);

    res.json({
      message: 'Client deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  addClient,
  getAllClients,
  searchClients,
  updateClient,
  deleteClient
};
