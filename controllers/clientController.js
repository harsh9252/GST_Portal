// const Client = require("../models/clientModel");
// const bcrypt = require("bcrypt");

// exports.getClients = (req, res) => {
//   Client.getAllClients((err, results) => {
//     if (err) return res.status(500).json({ error: err });
//     res.json(results);
//   });
// };

// exports.addClient = async (req, res) => {
//   const client = req.body;
//   try {
//     client.password = await bcrypt.hash(client.password, 10);
//     Client.addClient(client, (err, result) => {
//       if (err) return res.status(500).json({ error: err });
//       res.json({ message: "Client added", id: result.insertId });
//     });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// };

// exports.updateClient = async (req, res) => {
//   const id = req.params.id;
//   const client = req.body;
//   try {
//     if (client.password) {
//       client.password = await bcrypt.hash(client.password, 10);
//     }
//     Client.updateClient(id, client, (err, result) => {
//       if (err) return res.status(500).json({ error: err });
//       res.json({ message: "Client updated" });
//     });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// };

// exports.deleteClient = (req, res) => {
//   const id = req.params.id;
//   Client.deleteClient(id, (err) => {
//     if (err) return res.status(500).json({ error: err });
//     res.json({ message: "Client deleted" });
//   });
// };
const Client = require("../models/clientModel");

// Get all clients
exports.getClients = (req, res) => {
  Client.getAllClients((err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
};

// Add new client (no hashing)
exports.addClient = (req, res) => {
  const client = req.body;

  Client.addClient(client, (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Client added", id: result.insertId });
  });
};

// Update existing client (no hashing)
exports.updateClient = (req, res) => {
  const id = req.params.id;
  const client = req.body;

  Client.updateClient(id, client, (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Client updated" });
  });
};
exports.updateClientPassword = (req, res) => {
  const id = req.params.id;
  const { password } = req.body;

  if (!password) {
    return res.status(400).json({ error: "Password is required" });
  }

  Client.updatePassword(id, password, (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Password updated successfully" });
  });
};
exports.updateClientStatus = (req, res) => {
  const id = req.params.id;
  const { active } = req.body;

  if (typeof active !== "boolean") {
    return res.status(400).json({ error: "Active status must be boolean" });
  }

  Client.updateStatus(id, active, (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Client status updated successfully" });
  });
};
// Delete client
exports.deleteClient = (req, res) => {
  const id = req.params.id;
  Client.deleteClient(id, (err) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Client deleted" });
  });
};
