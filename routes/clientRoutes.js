const express = require("express");
const router = express.Router();
const clientController = require("../controllers/clientController");

router.get("/", clientController.getClients);
router.post("/", clientController.addClient);
router.put("/:id", clientController.updateClient);
router.delete("/:id", clientController.deleteClient);
//Existing imports...
router.patch("/:id/password", clientController.updateClientPassword);
router.patch("/:id/status", clientController.updateClientStatus);
module.exports = router;