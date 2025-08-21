const model = require("../models/apiRouteModel");

exports.getRoutes = (req, res) => {
  model.getAllRoutes((err, routes) => {
    if (err) return res.status(500).json({ error: "Failed to fetch routes" });
    res.json(routes);
  });
};

exports.addRoute = (req, res) => {
  model.addRoute(req.body, (err, result) => {
    if (err) return res.status(500).json({ error: "Failed to add route" });
    res.json({ message: "Route added successfully" });
  });
};

exports.updateRoute = (req, res) => {
  model.updateRoute(req.params.id, req.body, (err) => {
    if (err) return res.status(500).json({ error: "Failed to update route" });
    res.json({ message: "Route updated successfully" });
  });
};

exports.deleteRoute = (req, res) => {
  model.deleteRoute(req.params.id, (err) => {
    if (err) return res.status(500).json({ error: "Failed to delete route" });
    res.json({ message: "Route deleted successfully" });
  });
};
