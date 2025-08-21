const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { getSessionCookies } = require('../utils/sessionManager');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key';

const baseHeaders = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N)',
  'Accept-Encoding': 'gzip, deflate, br, zstd',
  'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
  'Connection': 'keep-alive',
  'Accept': 'application/json, text/plain, */*',
  'Referer': 'https://return.gst.gov.in/returns/auth/taxliab',
  'Origin': 'https://return.gst.gov.in',
};

// Authenticate-first middleware
function verifyJWT(req, res, next) {
  const raw = req.cookies.jwt || req.headers.authorization;
  let token = null;
  if (raw) {
    if (raw.startsWith('Bearer ')) token = raw.split(' ')[1];
    else token = raw;
  }
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Route: /api/ledger
router.get('/', verifyJWT, async (req, res) => {
  // Authenticate first! If here, req.user is present.

  const { fromDate, toDate, ledgerType } = req.query;

  // Now process and validate the dates
  if (!fromDate || !toDate) {
    return res.status(400).json({ error: 'Missing fromDate or toDate in query params' });
  }

  // Optional: validate date format (basic YYYY-MM-DD)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    return res.status(400).json({ error: 'Dates must be in YYYY-MM-DD format' });
  }

  const formattedFrom = formatDate(fromDate); // DD/MM/YYYY
  const formattedTo = formatDate(toDate);

  // Use per-user GST session cookies (ensure your sessionManager supports user mapping)
  const sessionCookies = getSessionCookies(req.user); // You may need: getSessionCookies(req.user.username)

  let url = `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${formattedFrom}&tdate=${formattedTo}`;
  // Optionally adjust URL based on ledgerType if desired

  try {
    const headers = {
      ...baseHeaders,
      Cookie: sessionCookies,
    };
    const response = await axios.get(url, { headers });
    return res.json({ data: response.data });
  } catch (err) {
    const msg = err?.response?.data?.message || err.message || 'Error fetching ledger';
    return res.status(500).json({ error: msg });
  }
});

// Helper for date formatting
function formatDate(input) {
  const [year, month, day] = input.split('-');
  return `${day}/${month}/${year}`;
}

module.exports = router;
