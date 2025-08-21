const db = require("../config/db");

const CompositionModel = {
  getAllCompositionClients: (callback) => {
    db.query(
      "SELECT id, name, gstin, registrationDate, gstType, gstr1Status, gstr3bStatus FROM myclient WHERE gstType = 'COMPOSITION'",
      (err, results) => {
        if (err) {
          console.error("❌ DB error:", err);
          return callback(err, null);
        }
        console.log("📦 Composition rows fetched in model:", results);
        callback(null, results);
      }
    );
  },
};

module.exports = CompositionModel;
