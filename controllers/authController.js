const bcrypt = require("bcrypt");
const Admin = require("../models/adminModel");
const db = require("../config/db");
const login = (req, res) => {
  const { email, password } = req.body;

  Admin.findAdminByEmail(email, async (err, admin) => {
    if (err) return res.status(500).json({ error: "Database error" });

    if (!admin) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const match = await bcrypt.compare(password, admin.password);

    if (!match) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.status(200).json({ message: "Login successful" });
  });
};

const updateAdmin = async (req, res) => {
  const { email, oldPassword, newPassword } = req.body;

  const sql = "SELECT * FROM admins WHERE email = ?";
  db.query(sql, [email], async (err, results) => {
    if (err) return res.status(500).json({ error: "Database error" });

    const admin = results[0];
    if (!admin) return res.status(404).json({ error: "Admin not found" });

    const match = await bcrypt.compare(oldPassword, admin.password);
    if (!match) return res.status(401).json({ error: "Incorrect old password" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const updateSql = "UPDATE admins SET password = ? WHERE email = ?";
    db.query(updateSql, [hashedPassword, email], (updateErr) => {
      if (updateErr) return res.status(500).json({ error: "Update failed" });
      res.status(200).json({ message: "Credentials updated successfully" });
    });
  });
};

module.exports = {
  login,updateAdmin
};
