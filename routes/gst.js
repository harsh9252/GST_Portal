// // routes/gst.js

// const express = require('express');
// const axios = require('axios');
// const {
//   storeSessionCookies,
//   getSessionCookies,
//   clearSessionCookies
// } = require('../utils/sessionManager');

// const router = express.Router();

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
//   'Accept-Encoding': 'gzip, deflate, br, zstd',
//   'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
//   'Connection': 'keep-alive'
// };

// router.get('/captcha', async (req, res) => {
//   try {
//     const rnd = Math.random();
//     const headers = {
//       ...baseHeaders,
//       'Referer': 'https://services.gst.gov.in/services/login',
//       'Accept': 'image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
//     };
//     const captchaResp = await axios.get(
//       `https://services.gst.gov.in/services/captcha?rnd=${rnd}`,
//       { headers, responseType: 'arraybuffer' }
//     );
//     storeSessionCookies(captchaResp.headers['set-cookie'] || []);
//     res.set('Content-Type', 'image/jpeg').send(captchaResp.data);
//   } catch (error) {
//     res.status(500).json({ error: 'Failed to fetch captcha' });
//   }
// });

// router.post('/login', async (req, res) => {
//   const { username, password, captcha } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }
//   try {
//     // Step 1: Login
//     const loginHeaders = {
//       ...baseHeaders,
//       'Content-Type': 'application/json;charset=UTF-8',
//       'Referer': 'https://services.gst.gov.in/services/login',
//       'Origin': 'https://services.gst.gov.in',
//       'Accept': 'application/json, text/plain, */*',
//       'Cookie': getSessionCookies()
//     };
//     const reqBody = { username, password, captcha };

//     const loginResp = await axios.post(
//       'https://services.gst.gov.in/services/authenticate',
//       reqBody,
//       { headers: loginHeaders, withCredentials: true }
//     );
//     storeSessionCookies(loginResp.headers['set-cookie'] || []);
//     const data = loginResp.data;

//     if (!data || (data.status_cd !== '1' && !getSessionCookies().includes('AuthToken='))) {
//       clearSessionCookies();
//       return res.status(401).json({ error: data?.message || 'Login failed' });
//     }

//     // Step 2: Fetch detailed profile with POST
//     const profileHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://services.gst.gov.in/services/auth/myprofile',
//       'Origin': 'https://services.gst.gov.in',
//       'Cookie': getSessionCookies()
//     };

//     const profileResp = await axios.post(
//       'https://services.gst.gov.in/services/auth/profile/detail',
//       {}, // Empty body
//       { headers: profileHeaders, withCredentials: true }
//     );

//     storeSessionCookies(profileResp.headers['set-cookie'] || []);

//     res.json({
//       success: true,
//       message: 'Login and profile fetch successful',
//       profile: profileResp.data
//     });
//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or profile fetch failed',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// module.exports = router;
const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const {
  storeSessionCookies,
  getSessionCookies,
  clearSessionCookies
} = require('../utils/sessionManager');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_please_change';
const JWT_EXPIRES_IN = '30m'; // 30 minutes

const baseHeaders = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
  'Accept-Encoding': 'gzip, deflate, br, zstd',
  'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
  'Connection': 'keep-alive'
};

// JWT verify middleware
function verifyJWT(req, res, next) {
  const token = req.cookies.jwt || req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided, authentication required' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// GET captcha (no auth required)
router.get('/captcha', async (req, res) => {
  try {
    const rnd = Math.random();
    const headers = {
      ...baseHeaders,
      'Referer': 'https://services.gst.gov.in/services/login',
      'Accept': 'image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
    };
    const captchaResp = await axios.get(
      `https://services.gst.gov.in/services/captcha?rnd=${rnd}`,
      { headers, responseType: 'arraybuffer' }
    );
    storeSessionCookies(captchaResp.headers['set-cookie'] || []);
    res.set('Content-Type', 'image/jpeg').send(captchaResp.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch captcha' });
  }
});

// POST login (returns jwt, sets cookie, manages GST remote cookies)
router.post('/login', async (req, res) => {
  const { username, password, captcha } = req.body;
  if (!username || !password || !captcha) {
    return res.status(400).json({ error: 'Missing username, password, or captcha' });
  }
  try {
    // Step 1: Login
    const loginHeaders = {
      ...baseHeaders,
      'Content-Type': 'application/json;charset=UTF-8',
      'Referer': 'https://services.gst.gov.in/services/login',
      'Origin': 'https://services.gst.gov.in',
      'Accept': 'application/json, text/plain, */*',
      'Cookie': getSessionCookies()
    };
    const reqBody = { username, password, captcha };

    const loginResp = await axios.post(
      'https://services.gst.gov.in/services/authenticate',
      reqBody,
      { headers: loginHeaders, withCredentials: true }
    );
    storeSessionCookies(loginResp.headers['set-cookie'] || []);
    const data = loginResp.data;

    if (!data || (data.status_cd !== '1' && !getSessionCookies().includes('AuthToken='))) {
      clearSessionCookies();
      return res.status(401).json({ error: data?.message || 'Login failed' });
    }

    // Step 2: Fetch detailed profile
    const profileHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://services.gst.gov.in/services/auth/myprofile',
      'Origin': 'https://services.gst.gov.in',
      'Cookie': getSessionCookies()
    };

    const profileResp = await axios.post(
      'https://services.gst.gov.in/services/auth/profile/detail',
      {}, // Empty body
      { headers: profileHeaders, withCredentials: true }
    );

    storeSessionCookies(profileResp.headers['set-cookie'] || []);

    // =====================================
    // JWT
    // =====================================
    const jwtPayload = {
      username,
      loginTime: Date.now()
    };
    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    res
      .cookie('jwt', token, {
        httpOnly: true,
        maxAge: 30 * 60 * 1000, // 30 min in ms
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
      })
      .json({
        success: true,
        message: 'Login and profile fetch successful',
        profile: profileResp.data,
        token // also sent in body for SPA/mobile if desired
      });

  } catch (err) {
    clearSessionCookies();
    res.status(500).json({
      error: 'Login or profile fetch failed',
      details: err?.response?.data || err.message
    });
  }
});

// Example: GET /profile (protected, needs JWT)
router.get('/profile', verifyJWT, async (req, res) => {
  try {
    // Optionally fetch live profile from GST using session cookies here,
    // or just return the JWT payload.
    res.json({
      user: req.user,
      message: 'JWT-authenticated request. You may fetch GST info using session cookies if needed.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Profile fetch failed.' });
  }
});

// POST /logout (clear GST session, clear jwt)
router.post('/logout', (req, res) => {
  clearSessionCookies();
  res.clearCookie('jwt');
  res.json({ success: true, message: 'Logged out, all sessions cleared.' });
});

module.exports = router;
