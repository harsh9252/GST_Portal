const AdminConfigModel = require("../models/adminConfigModel");

const getLoginContent = (req, res) => {
  AdminConfigModel.getLoginConfig((err, config) => {
    if (err) {
      console.error("Error in getLoginContent:", err);
      return res.status(500).json({ error: "Internal Server Error" });
    }

    if (!config) {
      return res.status(404).json({ error: "Config not found" });
    }

    const bullets = config.left_panel_bullets
      ? config.left_panel_bullets.split(";").map((b) => b.trim())
      : [];

    res.status(200).json({
      ...config,
      left_panel_bullets: bullets,
    });
  });
};

const updateLoginContent = (req, res) => {
  const content = req.body;

  AdminConfigModel.updateLoginConfig(content, (err, result) => {
    if (err) {
      console.error("Error in updateLoginContent:", err);
      return res.status(500).json({ error: "Update failed" });
    }

    res.status(200).json({ message: "Login content updated successfully" });
  });
};

module.exports = {
  getLoginContent,
  updateLoginContent,
};
