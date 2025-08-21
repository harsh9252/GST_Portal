const db = require("../config/db");

exports.getAllClients = (callback) => {
  db.query("SELECT * FROM myclient", callback);
};

exports.addClient = (client, callback) => {
  const sql = `INSERT INTO myclient SET ?`;
  db.query(sql, client, callback);
};
exports.updateClient = (id, client, callback) => {
  const sql = `UPDATE myclient SET ? WHERE id = ?`;
  db.query(sql, [client, id], callback);
};
exports.updatePassword = (id, password, callback) => {
  const sql = `UPDATE myclient SET password = ? WHERE id = ?`;
  db.query(sql, [password, id], callback);
};
exports.updateStatus = (id, active, callback) => {
  const sql = `UPDATE myclient SET status = ? WHERE id = ?`;
  db.query(sql, [active ? 1 : 0, id], callback);
};
exports.deleteClient = (id, callback) => {
  db.query("DELETE FROM myclient WHERE id = ?", [id], callback);
};
