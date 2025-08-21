const db = require("../config/db");

const getAllRoutes = (callback) => {
  db.query("SELECT * FROM service", (err, results) => {
    if (err) return callback(err);
    callback(null, results);
  });
};

const addRoute = (route, callback) => {
  const sql = `INSERT INTO service (name, endpoint, target_module, is_active) VALUES (?, ?, ?, ?)`;
  const values = [route.name, route.endpoint, route.target_module, route.is_active];
  db.query(sql, values, callback);
};

const updateRoute = (id, route, callback) => {
  const sql = `
    UPDATE service SET name = ?, endpoint = ?, target_module = ?, is_active = ? WHERE id = ?
  `;
  const values = [route.name, route.endpoint, route.target_module, route.is_active, id];
  db.query(sql, values, callback);
};

const deleteRoute = (id, callback) => {
  db.query("DELETE FROM service WHERE id = ?", [id], callback);
};

module.exports = { getAllRoutes, addRoute, updateRoute, deleteRoute };
