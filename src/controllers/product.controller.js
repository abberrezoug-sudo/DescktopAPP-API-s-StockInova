const Product = require('../models/product.model');

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function validateProductBody(body) {
  const requiredFields = ['product_name', 'serial_number', 'unit_price', 'initial_quantity'];
  const missingFields = requiredFields.filter((field) => isEmpty(body[field]));

  if (missingFields.length > 0) {
    throw createError(400, `Missing required fields: ${missingFields.join(', ')}`);
  }

  const unitPrice = Number(body.unit_price);
  const initialQuantity = Number(body.initial_quantity);

  if (Number.isNaN(unitPrice) || unitPrice < 0) {
    throw createError(400, 'unit_price must be a valid positive number');
  }

  if (!Number.isInteger(initialQuantity) || initialQuantity < 0) {
    throw createError(400, 'initial_quantity must be a valid positive integer');
  }

  return {
    product_name: String(body.product_name).trim(),
    serial_number: String(body.serial_number).trim(),
    unit_price: unitPrice,
    initial_quantity: initialQuantity
  };
}

function validateProductUpdateBody(body) {
  const allowedFields = ['product_name', 'serial_number', 'unit_price', 'initial_quantity'];
  const hasAtLeastOneField = allowedFields.some((field) => !isEmpty(body[field]));

  if (!hasAtLeastOneField) {
    throw createError(400, 'At least one product field is required');
  }

  const productData = {
    product_name: undefined,
    serial_number: undefined,
    unit_price: undefined,
    initial_quantity: undefined
  };

  if (!isEmpty(body.product_name)) {
    productData.product_name = String(body.product_name).trim();
  }

  if (!isEmpty(body.serial_number)) {
    productData.serial_number = String(body.serial_number).trim();
  }

  if (!isEmpty(body.unit_price)) {
    const unitPrice = Number(body.unit_price);

    if (Number.isNaN(unitPrice) || unitPrice < 0) {
      throw createError(400, 'unit_price must be a valid positive number');
    }

    productData.unit_price = unitPrice;
  }

  if (!isEmpty(body.initial_quantity)) {
    const initialQuantity = Number(body.initial_quantity);

    if (!Number.isInteger(initialQuantity) || initialQuantity < 0) {
      throw createError(400, 'initial_quantity must be a valid positive integer');
    }

    productData.initial_quantity = initialQuantity;
  }

  return productData;
}

function getProductId(req) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw createError(400, 'Invalid product id');
  }

  return id;
}

function formatProduct(product) {
  const stockStatus = product.initial_quantity < 10 ? 'faible' : 'fort';
  const availabilityStatus = product.initial_quantity > 0 ? 'disponible' : 'non disponible';

  return {
    ...product,
    statut_stock: stockStatus,
    disponibilite: availabilityStatus
  };
}

async function addProduct(req, res, next) {
  try {
    const productData = validateProductBody(req.body);
    const existingProduct = Product.findProductBySerialNumber(productData.serial_number);

    if (existingProduct) {
      throw createError(409, 'Serial number already exists');
    }

    const product = Product.createProduct(productData);

    res.status(201).json({
      message: 'Product created successfully',
      data: formatProduct(product)
    });
  } catch (error) {
    next(error);
  }
}

async function getAllProducts(req, res, next) {
  try {
    const products = Product.getAllProducts().map(formatProduct);

    res.json({
      message: 'Products fetched successfully',
      data: products
    });
  } catch (error) {
    next(error);
  }
}

async function searchProducts(req, res, next) {
  try {
    const query = String(req.query.q || '').trim();

    if (!query) {
      throw createError(400, 'Search query is required');
    }

    const products = Product.searchProducts(query).map(formatProduct);

    res.json({
      message: 'Products search successfully',
      data: products
    });
  } catch (error) {
    next(error);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = getProductId(req);
    const existingProduct = Product.findProductById(id);

    if (!existingProduct) {
      throw createError(404, 'Product not found');
    }

    const productData = validateProductUpdateBody(req.body);

    if (productData.serial_number) {
      const productWithSameSerial = Product.findProductBySerialNumber(productData.serial_number);

      if (productWithSameSerial && productWithSameSerial.id !== id) {
        throw createError(409, 'Serial number already exists');
      }
    }

    const product = Product.updateProduct(id, productData);

    res.json({
      message: 'Product updated successfully',
      data: formatProduct(product)
    });
  } catch (error) {
    next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = getProductId(req);
    const existingProduct = Product.findProductById(id);

    if (!existingProduct) {
      throw createError(404, 'Product not found');
    }

    Product.deleteProduct(id);

    res.json({
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
}

async function getStatistics(req, res, next) {
  try {
    const products = Product.getAllProducts();
    const totalStockValue = products.reduce((total, product) => {
      return total + (Number(product.unit_price) * Number(product.initial_quantity));
    }, 0);
    const lowStockProducts = products.filter((product) => product.initial_quantity < 10).length;
    const strongStockProducts = products.filter((product) => product.initial_quantity >= 10).length;
    const availableProducts = products.filter((product) => product.initial_quantity > 0).length;
    const unavailableProducts = products.filter((product) => product.initial_quantity === 0).length;

    res.json({
      message: 'Product statistics fetched successfully',
      data: {
        nombre_total_produits: products.length,
        valeur_totale_stock: totalStockValue,
        produits_disponibles: availableProducts,
        produits_non_disponibles: unavailableProducts,
        total_disponible_et_non_disponible: availableProducts + unavailableProducts,
        produits_stock_faible: lowStockProducts,
        produits_stock_fort: strongStockProducts
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  addProduct,
  getAllProducts,
  searchProducts,
  updateProduct,
  deleteProduct,
  getStatistics
};
