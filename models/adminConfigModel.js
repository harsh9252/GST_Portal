const db = require("../config/db");

const getLoginConfig = (callback) => {
  const query = `
    SELECT 
      login_heading, 
      login_subheading, 
      left_panel_title, 
      left_panel_description, 
      left_panel_bullets, 
      left_panel_image_url 
    FROM admins
    LIMIT 1
  `;

  db.query(query, (err, results) => {
    if (err) return callback(err, null);
    if (results.length === 0) return callback(null, null);
    callback(null, results[0]);
  });
};

const updateLoginConfig = (data, callback) => {
  const {
    login_heading,
    login_subheading,
    left_panel_title,
    left_panel_description,
    left_panel_bullets,
    left_panel_image_url,
  } = data;

  const query = `
    UPDATE admins SET 
      login_heading = ?, 
      login_subheading = ?, 
      left_panel_title = ?, 
      left_panel_description = ?, 
      left_panel_bullets = ?, 
      left_panel_image_url = ?
    LIMIT 1
  `;

  db.query(
    query,
    [
      login_heading,
      login_subheading,
      left_panel_title,
      left_panel_description,
      left_panel_bullets,
      left_panel_image_url,
    ],
    (err, result) => {
      if (err) return callback(err);
      callback(null, result);
    }
  );
};

module.exports = {
  getLoginConfig,
  updateLoginConfig,
};
