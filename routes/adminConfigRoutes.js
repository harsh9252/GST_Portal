const express = require('express');
const router = express.Router();
const adminConfigController = require('../controllers/adminConfigController');

// GET login content config
router.get('/login-content', adminConfigController.getLoginContent);
router.post("/update-login-content", adminConfigController.updateLoginContent);
module.exports = router;
