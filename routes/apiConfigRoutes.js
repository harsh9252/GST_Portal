const express = require("express");
const router = express.Router();
const apiConfigController = require("../models/ApiConfig");

router.get("/api-endpoints", (req, res) => {
  apiConfigController.getApiEndpoints((err, endpoints) => {
    if (err) {
      console.error("Error fetching API endpoints:", err);
      return res.status(500).json({ error: "Failed to load API endpoints" });
    }
    res.json(endpoints);
  });
});

module.exports = router;
