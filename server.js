const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const dotenv = require("dotenv");
const session = require("express-session");
const path = require("path");

const authRoutes = require("./routes/authRoutes");
const clientRoutes = require("./routes/clientRoutes");
const regularRoutes = require("./routes/regularRoutes");
const compositionRoutes = require("./routes/compositionRoutes");
const taxpayerRoutes = require("./routes/searchTaxpayer");
const adminConfigRoutes = require("./routes/adminConfigRoutes");
const uploadRoute = require("./routes/upload");
const services = require("./routes/apiRouteRoutes");
const gstRoutes = require("./routes/gst"); // ✅ GST login/profile route
const Comp4A = require("./routes/comp4A"); // ✅ GST login/profile route
const cashLegder = require("./routes/cashLegder"); // ✅ GST login/profile route
const apiConfigRoutes = require("./routes/apiConfigRoutes");
const ledgerRoutes = require('./routes/ledger');
const GSTR2A = require('./routes/GSTR2A');
const GSTR2B = require('./routes/GSTR2B');

dotenv.config();
const app = express();

app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

app.use(express.json());
app.use(cookieParser());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use(session({
  secret: "gst-secret",
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

// ✅ Route setup
app.use("/api", authRoutes);
app.use("/api/config", adminConfigRoutes);
app.use("/api/config", apiConfigRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/regularclients", regularRoutes);
app.use("/api", compositionRoutes);
app.use("/api/taxpayer", taxpayerRoutes);
app.use("/api", uploadRoute);
app.use("/api/routes", services);
app.use("/api/gst", gstRoutes); // ✅ GST captcha/login/profile
app.use("/4A/api/gst", Comp4A); // ✅ GST captcha/login/comp4A
app.use("/legder/api/gst", cashLegder); // ✅ GST captcha/login/comp4A
app.use('/api/ledger', ledgerRoutes);
app.use('/gstr2a/api', GSTR2A);
app.use('/gstr2b/api', GSTR2B);
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
