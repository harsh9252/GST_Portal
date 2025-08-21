const express = require("express");
const router = express.Router();
const { login,updateAdmin  } = require("../controllers/authController");

router.post("/login", login);
router.post("/update-admin", updateAdmin);

module.exports = router;
