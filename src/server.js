require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');

const authRoutes = require('./routes/auth.routes');
const productRoutes = require('./routes/product.routes');
const clientRoutes = require('./routes/client.routes');
const invoiceRoutes = require('./routes/invoice.routes');
const { initDatabase } = require('./models/business.model');
const { initProductTable } = require('./models/product.model');
const { initClientTable } = require('./models/client.model');
const { initInvoiceTables } = require('./models/invoice.model');

const PORT = process.env.PORT || 5000;
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/', (req, res) => {
  res.json({
    message: 'Desktop backend API is running',
    endpoints: {
      signup: 'POST /api/auth/signup',
      login: 'POST /api/auth/login',
      getBusinessProfile: 'GET /api/auth/businesses/:id/profile',
      updateBusinessProfile: 'PATCH /api/auth/businesses/:id/profile',
      updateBusinessProfilePhoto: 'PATCH /api/auth/businesses/:id/profile-photo',
      businessStatistics: 'GET /api/auth/businesses/:id/statistics',
      addProduct: 'POST /api/products/addProduct',
      getAllProducts: 'GET /api/products/getAllProducts',
      productStatistics: 'GET /api/products/statistics',
      searchProducts: 'GET /api/products/search?q=word',
      updateProduct: 'PATCH /api/products/:id',
      deleteProduct: 'DELETE /api/products/:id',
      addClient: 'POST /api/clients/addClient',
      getAllClients: 'GET /api/clients/getAllClients',
      searchClients: 'GET /api/clients/search?q=word',
      updateClient: 'PATCH /api/clients/:id',
      deleteClient: 'DELETE /api/clients/:id',
      addInvoice: 'POST /api/invoices/addInvoice',
      getAllInvoices: 'GET /api/invoices/getAllInvoices',
      getInvoice: 'GET /api/invoices/:id'
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/invoices', invoiceRoutes);

function errorHandler(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Profile photo file is too large. Maximum size is 2MB'
      : error.message;

    res.status(400).json({ message });
    return;
  }

  const statusCode = error.statusCode || 500;

  res.status(statusCode).json({
    message: error.message || 'Internal server error'
  });
}

app.use(errorHandler);

try {
  initDatabase();
  initProductTable();
  initClientTable();
  initInvoiceTables();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
} catch (error) {
  console.error('Failed to initialize server:', error);
  process.exit(1);
}
