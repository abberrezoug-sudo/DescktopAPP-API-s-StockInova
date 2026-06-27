const express = require('express');

const productController = require('../controllers/product.controller');

const router = express.Router();

router.post('/addProduct', productController.addProduct);
router.get('/getAllProducts', productController.getAllProducts);
router.get('/statistics', productController.getStatistics);
router.get('/search', productController.searchProducts);
router.patch('/:id', productController.updateProduct);
router.delete('/:id', productController.deleteProduct);

module.exports = router;
