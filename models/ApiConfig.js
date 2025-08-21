const db = require("../config/db");

const getApiEndpoints = (callback) => {
  const query = "SELECT name, endpoint FROM service";

  db.query(query, (err, results) => {
    if (err) return callback(err, null);

    const endpointMap = {};
    results.forEach((row) => {
      endpointMap[row.name] = row.endpoint;
    });

    callback(null, endpointMap);
  });
};

module.exports = {
  getApiEndpoints,
};
