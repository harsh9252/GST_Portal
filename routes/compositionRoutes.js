const express = require("express");
const router = express.Router();
const compositionController = require("../controllers/compositionController");

router.get("/composition", compositionController.getCompositionClients);

module.exports = router;
