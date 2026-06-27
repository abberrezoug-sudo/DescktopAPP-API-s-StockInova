const express = require('express');

const clientController = require('../controllers/client.controller');

const router = express.Router();

router.post('/addClient', clientController.addClient);
router.get('/getAllClients', clientController.getAllClients);
router.get('/search', clientController.searchClients);
router.patch('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);

module.exports = router;
