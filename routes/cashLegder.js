// const express = require('express');
// const axios = require('axios');
// const jwt = require('jsonwebtoken');
// const {
//   storeSessionCookies,
//   getSessionCookies,
//   clearSessionCookies
// } = require('../utils/sessionManager');

// const router = express.Router();

// const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_please_change';
// const JWT_EXPIRES_IN = '30m';

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
//   'Accept-Encoding': 'gzip, deflate, br, zstd',
//   'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
//   'Connection': 'keep-alive'
// };

// // JWT verify middleware
// function verifyJWT(req, res, next) {
//   const token = req.cookies.jwt || req.headers.authorization?.split(' ')[1];
//   if (!token) {
//     return res.status(401).json({ error: 'No token provided, authentication required' });
//   }
//   try {
//     const decoded = jwt.verify(token, JWT_SECRET);
//     req.user = decoded;
//     next();
//   } catch (err) {
//     return res.status(401).json({ error: 'Invalid or expired token' });
//   }
// }

// // GET captcha (no auth required)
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

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha, fdate, tdate } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }

//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate)' });
//   }

//   try {
//     // Step 1: Authenticate with GST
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

//     // Step 2: Fetch cash details
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     console.log(`Fetching cash details from ${fdate} to ${tdate}`);

//     const cashDetailsResp = await axios.get(
//       `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//       { headers: cashHeaders }
//     );

//     storeSessionCookies(cashDetailsResp.headers['set-cookie'] || []);

//     // Step 3: Create JWT
//     const jwtPayload = { username, loginTime: Date.now() };
//     const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

//     // Step 4: Respond
//     res
//       .cookie('jwt', token, {
//         httpOnly: true,
//         maxAge: 30 * 60 * 1000,
//         secure: process.env.NODE_ENV === 'production',
//         sameSite: 'strict'
//       })
//       .json({
//         success: true,
//         message: 'Login successful, cash details fetched',
//         period: {
//           fromDate: fdate,
//           toDate: tdate
//         },
//         cashDetails: cashDetailsResp.data,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or cash details fetch failed',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected route to fetch cash details with date range
// router.get('/cash-details', verifyJWT, async (req, res) => {
//   const { fdate, tdate } = req.query;
  
//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate) parameters' });
//   }

//   try {
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     const cashDetailsResp = await axios.get(
//       `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//       { headers: cashHeaders }
//     );

//     storeSessionCookies(cashDetailsResp.headers['set-cookie'] || []);

//     res.json({
//       success: true,
//       period: {
//         fromDate: fdate,
//         toDate: tdate
//       },
//       cashDetails: cashDetailsResp.data
//     });

//   } catch (err) {
//     res.status(500).json({
//       error: 'Failed to fetch cash details',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected profile route
// router.get('/profile', verifyJWT, async (req, res) => {
//   try {
//     res.json({
//       user: req.user,
//       message: 'JWT-authenticated request. Optionally fetch GST profile here.'
//     });
//   } catch (error) {
//     res.status(500).json({ error: 'Profile fetch failed.' });
//   }
// });

// // Logout route
// router.post('/logout', (req, res) => {
//   clearSessionCookies();
//   res.clearCookie('jwt');
//   res.json({ success: true, message: 'Logged out, all sessions cleared.' });
// });

// module.exports = router;
// const express = require('express');
// const axios = require('axios');
// const jwt = require('jsonwebtoken');
// const {
//   storeSessionCookies,
//   getSessionCookies,
//   clearSessionCookies
// } = require('../utils/sessionManager');

// const router = express.Router();

// const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_please_change';
// const JWT_EXPIRES_IN = '30m';

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
//   'Accept-Encoding': 'gzip, deflate, br, zstd',
//   'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
//   'Connection': 'keep-alive'
// };

// // JWT verify middleware
// function verifyJWT(req, res, next) {
//   const token = req.cookies.jwt || req.headers.authorization?.split(' ')[1];
//   if (!token) {
//     return res.status(401).json({ error: 'No token provided, authentication required' });
//   }
//   try {
//     const decoded = jwt.verify(token, JWT_SECRET);
//     req.user = decoded;
//     next();
//   } catch (err) {
//     return res.status(401).json({ error: 'Invalid or expired token' });
//   }
// }

// // GET captcha (no auth required)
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

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha, fdate, tdate } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }

//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate)' });
//   }

//   try {
//     // Step 1: Authenticate with GST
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

//     // Step 2: Fetch cash details
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     console.log(`Fetching cash details from ${fdate} to ${tdate}`);

//     const cashDetailsResp = await axios.get(
//       `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//       { headers: cashHeaders }
//     );

//     storeSessionCookies(cashDetailsResp.headers['set-cookie'] || []);

//     // Step 3: Create JWT
//     const jwtPayload = { username, loginTime: Date.now() };
//     const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

//     // Step 4: Respond
//     res
//       .cookie('jwt', token, {
//         httpOnly: true,
//         maxAge: 30 * 60 * 1000,
//         secure: process.env.NODE_ENV === 'production',
//         sameSite: 'strict'
//       })
//       .json({
//         success: true,
//         message: 'Login successful, cash details fetched',
//         period: {
//           fromDate: fdate,
//           toDate: tdate
//         },
//         cashDetails: cashDetailsResp.data,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or cash details fetch failed',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected route to fetch cash details with date range
// router.get('/cash-details', verifyJWT, async (req, res) => {
//   const { fdate, tdate } = req.query;
  
//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate) parameters' });
//   }

//   try {
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     const cashDetailsResp = await axios.get(
//       `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//       { headers: cashHeaders }
//     );

//     storeSessionCookies(cashDetailsResp.headers['set-cookie'] || []);

//     res.json({
//       success: true,
//       period: {
//         fromDate: fdate,
//         toDate: tdate
//       },
//       cashDetails: cashDetailsResp.data
//     });

//   } catch (err) {
//     res.status(500).json({
//       error: 'Failed to fetch cash details',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // NEW: Protected route to fetch ITC details with date range
// router.get('/itc-details', verifyJWT, async (req, res) => {
//   const { fdate, tdate } = req.query;
  
//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate) parameters' });
//   }

//   try {
//     const itcHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns/auth/ledger/detailedledger',
//       'Host': 'return.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     console.log(`Fetching ITC details from ${fdate} to ${tdate}`);

//     const itcDetailsResp = await axios.get(
//       `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//       { headers: itcHeaders }
//     );

//     storeSessionCookies(itcDetailsResp.headers['set-cookie'] || []);

//     res.json({
//       success: true,
//       period: {
//         fromDate: fdate,
//         toDate: tdate
//       },
//       itcDetails: itcDetailsResp.data
//     });

//   } catch (err) {
//     res.status(500).json({
//       error: 'Failed to fetch ITC details',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected profile route
// router.get('/profile', verifyJWT, async (req, res) => {
//   try {
//     res.json({
//       user: req.user,
//       message: 'JWT-authenticated request. Optionally fetch GST profile here.'
//     });
//   } catch (error) {
//     res.status(500).json({ error: 'Profile fetch failed.' });
//   }
// });

// // Logout route
// router.post('/logout', (req, res) => {
//   clearSessionCookies();
//   res.clearCookie('jwt');
//   res.json({ success: true, message: 'Logged out, all sessions cleared.' });
// });

// module.exports = router;



// const express = require('express');
// const axios = require('axios');
// const jwt = require('jsonwebtoken');
// const {
//   storeSessionCookies,
//   getSessionCookies,
//   clearSessionCookies
// } = require('../utils/sessionManager');

// const router = express.Router();

// const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key_please_change';
// const JWT_EXPIRES_IN = '30m';

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
//   'Accept-Encoding': 'gzip, deflate, br, zstd',
//   'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
//   'Connection': 'keep-alive'
// };

// // JWT verify middleware
// function verifyJWT(req, res, next) {
//   const token = req.cookies.jwt || req.headers.authorization?.split(' ')[1];
//   if (!token) {
//     return res.status(401).json({ error: 'No token provided, authentication required' });
//   }
//   try {
//     const decoded = jwt.verify(token, JWT_SECRET);
//     req.user = decoded;
//     next();
//   } catch (err) {
//     return res.status(401).json({ error: 'Invalid or expired token' });
//   }
// }

// // GET captcha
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

// // POST login - Fetch both APIs at once
// router.post('/login', async (req, res) => {
//   const { username, password, captcha, fdate, tdate } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }

//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate)' });
//   }

//   try {
//     // Step 1: Authenticate with GST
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

//     // Step 2: Fetch both APIs simultaneously
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     const itcHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns/auth/ledger/detailedledger',
//       'Host': 'return.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     console.log(`Fetching both Cash and ITC details from ${fdate} to ${tdate}`);

//     // Fetch both APIs concurrently
//     const [cashDetailsResp, itcDetailsResp] = await Promise.allSettled([
//       axios.get(
//         `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//         { headers: cashHeaders }
//       ),
//       axios.get(
//         `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//         { headers: itcHeaders }
//       )
//     ]);

//     // Process results
//     const result = {
//       success: true,
//       message: 'Login successful, both APIs fetched',
//       period: {
//         fromDate: fdate,
//         toDate: tdate
//       },
//       cashDetails: null,
//       itcDetails: null,
//       errors: []
//     };

//     // Handle Cash Details response
//     if (cashDetailsResp.status === 'fulfilled') {
//       result.cashDetails = cashDetailsResp.value.data;
//       storeSessionCookies(cashDetailsResp.value.headers['set-cookie'] || []);
//       console.log('Cash details fetched successfully');
//     } else {
//       result.errors.push(`Cash Details Error: ${cashDetailsResp.reason?.message || 'Unknown error'}`);
//       console.error('Cash details fetch failed:', cashDetailsResp.reason);
//     }

//     // Handle ITC Details response
//     if (itcDetailsResp.status === 'fulfilled') {
//       result.itcDetails = itcDetailsResp.value.data;
//       storeSessionCookies(itcDetailsResp.value.headers['set-cookie'] || []);
//       console.log('ITC details fetched successfully');
//     } else {
//       result.errors.push(`ITC Details Error: ${itcDetailsResp.reason?.message || 'Unknown error'}`);
//       console.error('ITC details fetch failed:', itcDetailsResp.reason);
//     }

//     // Step 3: Create JWT
//     const jwtPayload = { username, loginTime: Date.now() };
//     const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

//     result.token = token;

//     // Step 4: Respond
//     res
//       .cookie('jwt', token, {
//         httpOnly: true,
//         maxAge: 30 * 60 * 1000,
//         secure: process.env.NODE_ENV === 'production',
//         sameSite: 'strict'
//       })
//       .json(result);

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or data fetch failed',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected route to refresh both APIs
// router.get('/refresh-details', verifyJWT, async (req, res) => {
//   const { fdate, tdate } = req.query;
  
//   if (!fdate || !tdate) {
//     return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate) parameters' });
//   }

//   try {
//     const cashHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
//       'Host': 'payment.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     const itcHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns/auth/ledger/detailedledger',
//       'Host': 'return.gst.gov.in',
//       'Sec-Fetch-Dest': 'empty',
//       'Sec-Fetch-Mode': 'cors',
//       'Sec-Fetch-Site': 'same-origin',
//       'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
//       'sec-ch-ua-mobile': '?1',
//       'sec-ch-ua-platform': '"Android"',
//       'Cookie': getSessionCookies()
//     };

//     // Fetch both APIs concurrently
//     const [cashDetailsResp, itcDetailsResp] = await Promise.allSettled([
//       axios.get(
//         `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//         { headers: cashHeaders }
//       ),
//       axios.get(
//         `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
//         { headers: itcHeaders }
//       )
//     ]);

//     const result = {
//       success: true,
//       period: {
//         fromDate: fdate,
//         toDate: tdate
//       },
//       cashDetails: null,
//       itcDetails: null,
//       errors: []
//     };

//     // Process results
//     if (cashDetailsResp.status === 'fulfilled') {
//       result.cashDetails = cashDetailsResp.value.data;
//       storeSessionCookies(cashDetailsResp.value.headers['set-cookie'] || []);
//     } else {
//       result.errors.push(`Cash Details Error: ${cashDetailsResp.reason?.message || 'Unknown error'}`);
//     }

//     if (itcDetailsResp.status === 'fulfilled') {
//       result.itcDetails = itcDetailsResp.value.data;
//       storeSessionCookies(itcDetailsResp.value.headers['set-cookie'] || []);
//     } else {
//       result.errors.push(`ITC Details Error: ${itcDetailsResp.reason?.message || 'Unknown error'}`);
//     }

//     res.json(result);

//   } catch (err) {
//     res.status(500).json({
//       error: 'Failed to refresh details',
//       details: err?.response?.data || err.message
//     });
//   }
// });

// // Protected profile route
// router.get('/profile', verifyJWT, async (req, res) => {
//   try {
//     res.json({
//       user: req.user,
//       message: 'JWT-authenticated request.'
//     });
//   } catch (error) {
//     res.status(500).json({ error: 'Profile fetch failed.' });
//   }
// });

// // Logout route
// router.post('/logout', (req, res) => {
//   clearSessionCookies();
//   res.clearCookie('jwt');
//   res.json({ success: true, message: 'Logged out, all sessions cleared.' });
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
const JWT_EXPIRES_IN = '30m';

const baseHeaders = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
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

// GET captcha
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
    console.error('Captcha fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch captcha' });
  }
});

// POST login - Fetch both APIs at once
router.post('/login', async (req, res) => {
  const { username, password, captcha, fdate, tdate } = req.body;
  if (!username || !password || !captcha) {
    return res.status(400).json({ error: 'Missing username, password, or captcha' });
  }

  if (!fdate || !tdate) {
    return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate)' });
  }

  try {
    // Step 1: Authenticate with GST
    const loginHeaders = {
      ...baseHeaders,
      'Content-Type': 'application/json;charset=UTF-8',
      'Referer': 'https://services.gst.gov.in/services/login',
      'Origin': 'https://services.gst.gov.in',
      'Accept': 'application/json, text/plain, */*',
      'Cookie': getSessionCookies()
    };

    const reqBody = { username, password, captcha };
    console.log('Attempting login for user:', username);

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

    console.log('Login successful, fetching data...');

    // Step 2: Fetch both APIs simultaneously with detailed logging
    const cashHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
      'Host': 'payment.gst.gov.in',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
      'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"Android"',
      'Cookie': getSessionCookies()
    };

    const itcHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://return.gst.gov.in/returns/auth/ledger/detailedledger',
      'Host': 'return.gst.gov.in',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
      'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"Android"',
      'Cookie': getSessionCookies()
    };

    console.log(`Fetching Cash and ITC details from ${fdate} to ${tdate}`);

    // Fetch both APIs concurrently
    const [cashDetailsResp, itcDetailsResp] = await Promise.allSettled([
      axios.get(
        `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
        { headers: cashHeaders, timeout: 30000 }
      ),
      axios.get(
        `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
        { headers: itcHeaders, timeout: 30000 }
      )
    ]);

    // Process results
    const result = {
      success: true,
      message: 'Login successful',
      period: { fromDate: fdate, toDate: tdate },
      cashDetails: null,
      itcDetails: null,
      errors: [],
      debug: {
        cashApiStatus: cashDetailsResp.status,
        itcApiStatus: itcDetailsResp.status
      }
    };

    // Handle Cash Details response
    if (cashDetailsResp.status === 'fulfilled') {
      result.cashDetails = cashDetailsResp.value.data;
      result.debug.cashResponse = 'Success';
      storeSessionCookies(cashDetailsResp.value.headers['set-cookie'] || []);
      console.log('Cash details fetched successfully:', JSON.stringify(cashDetailsResp.value.data, null, 2));
    } else {
      result.errors.push(`Cash API Error: ${cashDetailsResp.reason?.message || 'Unknown error'}`);
      result.debug.cashResponse = cashDetailsResp.reason?.message || 'Failed';
      console.error('Cash details error:', cashDetailsResp.reason);
    }

    // Handle ITC Details response with detailed logging
    if (itcDetailsResp.status === 'fulfilled') {
      const itcData = itcDetailsResp.value.data;
      console.log('ITC API Raw Response:', JSON.stringify(itcData, null, 2));
      
      // Always include ITC data even if empty for debugging
      result.itcDetails = itcData;
      result.debug.itcResponse = 'Success';
      result.debug.itcDataType = Array.isArray(itcData) ? 'array' : typeof itcData;
      result.debug.itcDataKeys = typeof itcData === 'object' ? Object.keys(itcData) : 'N/A';
      
      // Check if ITC response has meaningful data
      if (itcData && (
        (Array.isArray(itcData) && itcData.length > 0) ||
        (typeof itcData === 'object' && Object.keys(itcData).length > 0)
      )) {
        console.log('ITC details fetched with data');
      } else {
        console.log('ITC API returned empty/no data');
        result.errors.push('ITC API returned no data for the specified date range');
      }
      
      storeSessionCookies(itcDetailsResp.value.headers['set-cookie'] || []);
    } else {
      result.errors.push(`ITC API Error: ${itcDetailsResp.reason?.message || 'Unknown error'}`);
      result.debug.itcResponse = itcDetailsResp.reason?.message || 'Failed';
      console.error('ITC details error:', itcDetailsResp.reason);
    }

    // Step 3: Create JWT
    const jwtPayload = { username, loginTime: Date.now() };
    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    result.token = token;

    // Update success message based on results
    if (result.cashDetails && result.itcDetails) {
      result.message = 'Login successful, both Cash and ITC details loaded';
    } else if (result.cashDetails) {
      result.message = 'Login successful, only Cash details loaded (ITC data may be empty)';
    } else if (result.itcDetails) {
      result.message = 'Login successful, only ITC details loaded (Cash data may be empty)';
    } else {
      result.message = 'Login successful, but no transaction data found';
    }

    console.log('Sending response:', {
      ...result,
      cashDetails: result.cashDetails ? 'Present' : 'Null',
      itcDetails: result.itcDetails ? 'Present' : 'Null'
    });

    res
      .cookie('jwt', token, {
        httpOnly: true,
        maxAge: 30 * 60 * 1000,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
      })
      .json(result);

  } catch (err) {
    console.error('Login error:', err);
    clearSessionCookies();
    res.status(500).json({
      error: 'Login or data fetch failed',
      details: err?.response?.data || err.message
    });
  }
});

// Protected route to refresh both APIs
router.get('/refresh-details', verifyJWT, async (req, res) => {
  const { fdate, tdate } = req.query;
  
  if (!fdate || !tdate) {
    return res.status(400).json({ error: 'Missing from date (fdate) or to date (tdate) parameters' });
  }

  try {
    const cashHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://payment.gst.gov.in/payment/auth/ledger/detailedledger',
      'Host': 'payment.gst.gov.in',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
      'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"Android"',
      'Cookie': getSessionCookies()
    };

    const itcHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://return.gst.gov.in/returns/auth/ledger/detailedledger',
      'Host': 'return.gst.gov.in',
      'Sec-Fetch-Dest': 'empty',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Site': 'same-origin',
      'sec-ch-ua': '"Not;A=Brand";v="99", "Google Chrome";v="139", "Chromium";v="139"',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"Android"',
      'Cookie': getSessionCookies()
    };

    console.log(`Refreshing data from ${fdate} to ${tdate}`);

    // Fetch both APIs concurrently
    const [cashDetailsResp, itcDetailsResp] = await Promise.allSettled([
      axios.get(
        `https://payment.gst.gov.in/payment/auth/api/cashdetls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
        { headers: cashHeaders, timeout: 30000 }
      ),
      axios.get(
        `https://return.gst.gov.in/returns/auth/api/itcdtls?fdate=${encodeURIComponent(fdate)}&tdate=${encodeURIComponent(tdate)}`,
        { headers: itcHeaders, timeout: 30000 }
      )
    ]);

    const result = {
      success: true,
      period: { fromDate: fdate, toDate: tdate },
      cashDetails: null,
      itcDetails: null,
      errors: []
    };

    // Process results
    if (cashDetailsResp.status === 'fulfilled') {
      result.cashDetails = cashDetailsResp.value.data;
      storeSessionCookies(cashDetailsResp.value.headers['set-cookie'] || []);
      console.log('Cash details refreshed successfully');
    } else {
      result.errors.push(`Cash Details Error: ${cashDetailsResp.reason?.message || 'Unknown error'}`);
      console.error('Cash details refresh error:', cashDetailsResp.reason);
    }

    if (itcDetailsResp.status === 'fulfilled') {
      result.itcDetails = itcDetailsResp.value.data;
      storeSessionCookies(itcDetailsResp.value.headers['set-cookie'] || []);
      console.log('ITC details refreshed successfully:', JSON.stringify(itcDetailsResp.value.data, null, 2));
    } else {
      result.errors.push(`ITC Details Error: ${itcDetailsResp.reason?.message || 'Unknown error'}`);
      console.error('ITC details refresh error:', itcDetailsResp.reason);
    }

    res.json(result);

  } catch (err) {
    console.error('Refresh error:', err);
    res.status(500).json({
      error: 'Failed to refresh details',
      details: err?.response?.data || err.message
    });
  }
});

// Protected profile route
router.get('/profile', verifyJWT, async (req, res) => {
  try {
    res.json({
      user: req.user,
      message: 'JWT-authenticated request.'
    });
  } catch (error) {
    res.status(500).json({ error: 'Profile fetch failed.' });
  }
});

// Logout route
router.post('/logout', (req, res) => {
  clearSessionCookies();
  res.clearCookie('jwt');
  res.json({ success: true, message: 'Logged out, all sessions cleared.' });
});

module.exports = router;
