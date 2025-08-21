const express = require("express");
const router = express.Router();
const regularController = require("../controllers/regularController");

router.get("/regular", regularController.getRegularClients);

module.exports = router;
