const express = require("express");
const router = express.Router();
const taxpayerController = require("../controllers/taxpayerController");

router.get("/captcha", taxpayerController.getCaptcha);
router.post("/search", taxpayerController.searchTaxpayer);

module.exports = router;
