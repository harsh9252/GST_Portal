const db = require("../config/db");

const RegularModel = {
  getAllRegularClients: (callback) => {
    db.query(
      "SELECT id, name, gstin, registrationDate, gstr1Status, gstr3bStatus FROM myclient WHERE gstType = 'REGULAR'",
      (err, results) => {
        if (err) {
          console.error("❌ DB error:", err);
          return callback(err, null);
        }
        console.log("📦 DB rows fetched in model:", results);
        callback(null, results);
      }
    );
  },
};

module.exports = RegularModel;
