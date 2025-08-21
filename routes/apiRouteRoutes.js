const express = require("express");
const router = express.Router();
const controller = require("../controllers/apiRouteController");

router.get("/", controller.getRoutes);
router.post("/", controller.addRoute);
router.put("/:id", controller.updateRoute);
router.delete("/:id", controller.deleteRoute);

module.exports = router;
