const CompositionModel = require("../models/compositionModel");

exports.getCompositionClients = (req, res) => {
  CompositionModel.getAllCompositionClients((err, clients) => {
    if (err) {
      return res.status(500).json({ error: "Failed to fetch composition clients" });
    }
    console.log("✅ Regular clients fetched:", clients);
    res.json(clients);
  });
};
