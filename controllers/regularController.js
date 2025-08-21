const RegularModel = require("../models/regularModel");

const getRegularClients = (req, res) => {
  RegularModel.getAllRegularClients((err, results) => {
    if (err) {
      console.error("❌ Error fetching regular clients:", err.message);
      return res.status(500).json({ error: "Internal Server Error" });
    }
    console.log("✅ Regular clients fetched:", results);
    res.json(results);
  });
};

module.exports = {
  getRegularClients,
};
