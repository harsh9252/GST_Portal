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
// const JWT_EXPIRES_IN = '30m'; // 30 minutes

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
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

// // Helper: Extract CTINs robustly (supports .stin shape)
// function extractCtinsFromSecSummary(summary) {
//   const set = new Set();

//   // ✅ Your real API format → sectionSummary.data.cpty[].stin
//   if (Array.isArray(summary?.data?.cpty)) {
//     summary.data.cpty.forEach(item => {
//       if (item?.stin) set.add(item.stin);
//     });
//   }

//   // Legacy/alternative shapes
//   if (Array.isArray(summary?.sec_dtls)) {
//     summary.sec_dtls.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.supplierSummary)) {
//     summary.supplierSummary.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.suppliers)) {
//     summary.suppliers.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.ctin_list)) {
//     summary.ctin_list.forEach(ctin => {
//       if (typeof ctin === 'string') set.add(ctin);
//       if (ctin?.ctin) set.add(ctin.ctin);
//     });
//   }

//   return Array.from(set);
// }

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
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

//     // Step 2: Fetch GST data
//     const gstHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns2/auth/gstr4a',
//       'Origin': 'https://return.gst.gov.in',
//       'Cookie': getSessionCookies()
//     };

//     const rtn_prd = '162017';
//     const rtn_typ = 'GSTR4A';

//     // a) Form details
//     const formDetailsResp = await axios.get(
//       `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${rtn_prd}&rtn_typ=${rtn_typ}`,
//       { headers: gstHeaders }
//     );

//     // b) Section summary (B2B)
//     const secSummaryResp = await axios.get(
//       `https://return.gst.gov.in/returns2/auth/api/gstr4a/secsummary?rtn_prd=${rtn_prd}&sec_name=B2B`,
//       { headers: gstHeaders }
//     );

//     const sectionSummaryData = secSummaryResp.data || {};
//     const ctins = extractCtinsFromSecSummary(sectionSummaryData);

//     // c) Per CTIN invoice fetch for B2B + CDN
//     const sectionsToFetch = ['B2B', 'CDN'];

//     async function fetchPerCtin(ctin) {
//       const results = {};
//       for (const section of sectionsToFetch) {
//         try {
//           const refHeaders = {
//             ...gstHeaders,
//             'Referer': section === 'B2B'
//               ? 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bcountersupplier'
//               : 'https://return.gst.gov.in/returns2/auth/gstr4a/cdncountersupplier'
//           };
//           const url = `https://return.gst.gov.in/returns2/auth/api/gstr4a/invoice?ctin=${encodeURIComponent(ctin)}&rtn_prd=${rtn_prd}&sec_name=${encodeURIComponent(section)}`;
//           const resp = await axios.get(url, { headers: refHeaders });
//           results[section] = resp.data;
//           storeSessionCookies(resp.headers['set-cookie'] || []);
//         } catch (e) {
//           results[section] = { error: true, details: e?.response?.data || e.message };
//         }
//       }
//       return { ctin, data: results };
//     }

//     const perCtinData = [];
//     for (const ctin of ctins) {
//       const item = await fetchPerCtin(ctin);
//       perCtinData.push(item);
//     }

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
//         message: 'Login successful, GST data fetched',
//         formDetails: formDetailsResp.data,
//         sectionSummary: sectionSummaryData,
//         ctins,
//         perCtinData,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or GST data fetch failed',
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
// const JWT_EXPIRES_IN = '30m'; // 30 minutes

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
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

// // Helper: Extract CTINs robustly (supports .stin shape)
// function extractCtinsFromSecSummary(summary) {
//   const set = new Set();

//   // ✅ Your real API format → sectionSummary.data.cpty[].stin
//   if (Array.isArray(summary?.data?.cpty)) {
//     summary.data.cpty.forEach(item => {
//       if (item?.stin) set.add(item.stin);
//     });
//   }

//   // Legacy/alternative shapes
//   if (Array.isArray(summary?.sec_dtls)) {
//     summary.sec_dtls.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.supplierSummary)) {
//     summary.supplierSummary.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.suppliers)) {
//     summary.suppliers.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.ctin_list)) {
//     summary.ctin_list.forEach(ctin => {
//       if (typeof ctin === 'string') set.add(ctin);
//       if (ctin?.ctin) set.add(ctin.ctin);
//     });
//   }

//   return Array.from(set);
// }

// // Helper function to get referer URL based on section
// function getRefererForSection(section) {
//   const refererMap = {
//     'B2B': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bcountersupplier',
//     'CDN': 'https://return.gst.gov.in/returns2/auth/gstr4a/cdncountersupplier',
//     'B2BA': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bacountersupplier',
//     'CNDA': 'https://return.gst.gov.in/returns2/auth/gstr4a/cndacountersupplier'
//   };
//   return refererMap[section] || 'https://return.gst.gov.in/returns2/auth/gstr4a';
// }

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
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

//     // Step 2: Fetch GST data
//     const gstHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns2/auth/gstr4a',
//       'Origin': 'https://return.gst.gov.in',
//       'Cookie': getSessionCookies()
//     };

//     const rtn_prd = '162017';
//     const rtn_typ = 'GSTR4A';

//     // a) Form details
//     const formDetailsResp = await axios.get(
//       `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${rtn_prd}&rtn_typ=${rtn_typ}`,
//       { headers: gstHeaders }
//     );

//     // b) Section summary (B2B)
//     const secSummaryResp = await axios.get(
//       `https://return.gst.gov.in/returns2/auth/api/gstr4a/secsummary?rtn_prd=${rtn_prd}&sec_name=B2B`,
//       { headers: gstHeaders }
//     );

//     const sectionSummaryData = secSummaryResp.data || {};
//     const ctins = extractCtinsFromSecSummary(sectionSummaryData);

//     // c) Per CTIN invoice fetch for all sections: B2B, CDN, B2BA, CNDA
//     const sectionsToFetch = ['B2B', 'CDN', 'B2BA', 'CNDA'];

//     async function fetchPerCtin(ctin) {
//       const results = {};
//       for (const section of sectionsToFetch) {
//         try {
//           const refHeaders = {
//             ...gstHeaders,
//             'Referer': getRefererForSection(section)
//           };
//           const url = `https://return.gst.gov.in/returns2/auth/api/gstr4a/invoice?ctin=${encodeURIComponent(ctin)}&rtn_prd=${rtn_prd}&sec_name=${encodeURIComponent(section)}`;
//           const resp = await axios.get(url, { headers: refHeaders });
//           results[section] = resp.data;
//           storeSessionCookies(resp.headers['set-cookie'] || []);
//         } catch (e) {
//           results[section] = { error: true, details: e?.response?.data || e.message };
//         }
//       }
//       return { ctin, data: results };
//     }

//     const perCtinData = [];
//     for (const ctin of ctins) {
//       const item = await fetchPerCtin(ctin);
//       perCtinData.push(item);
//     }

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
//         message: 'Login successful, GST data fetched',
//         formDetails: formDetailsResp.data,
//         sectionSummary: sectionSummaryData,
//         ctins,
//         perCtinData,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or GST data fetch failed',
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
// const JWT_EXPIRES_IN = '30m'; // 30 minutes

// const baseHeaders = {
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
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

// // Helper function to generate return period based on year and quarter
// function generateReturnPeriod(year, quarter) {
//   // GSTR 4A quarters mapping
//   // Q1: Apr-Jun (04-06) -> Period 01
//   // Q2: Jul-Sep (07-09) -> Period 02  
//   // Q3: Oct-Dec (10-12) -> Period 03
//   // Q4: Jan-Mar (01-03) -> Period 04 (of next fiscal year)
  
//   const quarterToPeriod = {
//     'Q1': '01', // Apr-Jun
//     'Q2': '02', // Jul-Sep
//     'Q3': '03', // Oct-Dec
//     'Q4': '04'  // Jan-Mar
//   };
  
//   // For Q4 (Jan-Mar), it belongs to the previous fiscal year
//   const fiscalYear = quarter === 'Q4' ? parseInt(year) - 1 : parseInt(year);
//   const period = quarterToPeriod[quarter];
  
//   // Format: Period + Last 2 digits of fiscal year (e.g., 162017 = period 16 of FY 2017-18)
//   // But based on the existing code, it seems like the format might be different
//   // Let me use a more standard approach: Quarter(01-04) + Year(2017)
//   return `${period}${fiscalYear}`;
// }

// // Helper function to get period display name
// function getPeriodDisplayName(year, quarter) {
//   const quarterNames = {
//     'Q1': 'Apr-Jun',
//     'Q2': 'Jul-Sep', 
//     'Q3': 'Oct-Dec',
//     'Q4': 'Jan-Mar'
//   };
  
//   const displayYear = quarter === 'Q4' ? `${parseInt(year)-1}-${year.slice(-2)}` : `${year}-${(parseInt(year)+1).toString().slice(-2)}`;
//   return `${quarterNames[quarter]} ${displayYear}`;
// }

// // GET available return periods
// router.get('/periods', (req, res) => {
//   try {
//     const currentYear = new Date().getFullYear();
//     const periods = [];
    
//     // Generate periods for last 5 years
//     for (let year = currentYear; year >= currentYear - 5; year--) {
//       ['Q1', 'Q2', 'Q3', 'Q4'].forEach(quarter => {
//         periods.push({
//           value: `${year}-${quarter}`,
//           label: getPeriodDisplayName(year.toString(), quarter),
//           year: year.toString(),
//           quarter: quarter,
//           returnPeriod: generateReturnPeriod(year.toString(), quarter)
//         });
//       });
//     }
    
//     // Sort by most recent first
//     periods.sort((a, b) => {
//       if (a.year !== b.year) return parseInt(b.year) - parseInt(a.year);
//       const qOrder = { 'Q4': 4, 'Q3': 3, 'Q2': 2, 'Q1': 1 };
//       return qOrder[b.quarter] - qOrder[a.quarter];
//     });
    
//     res.json({ success: true, periods });
//   } catch (error) {
//     res.status(500).json({ error: 'Failed to fetch periods' });
//   }
// });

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

// // Helper: Extract CTINs robustly (supports .stin shape)
// function extractCtinsFromSecSummary(summary) {
//   const set = new Set();

//   // ✅ Your real API format → sectionSummary.data.cpty[].stin
//   if (Array.isArray(summary?.data?.cpty)) {
//     summary.data.cpty.forEach(item => {
//       if (item?.stin) set.add(item.stin);
//     });
//   }

//   // Legacy/alternative shapes
//   if (Array.isArray(summary?.sec_dtls)) {
//     summary.sec_dtls.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.supplierSummary)) {
//     summary.supplierSummary.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.suppliers)) {
//     summary.suppliers.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.ctin_list)) {
//     summary.ctin_list.forEach(ctin => {
//       if (typeof ctin === 'string') set.add(ctin);
//       if (ctin?.ctin) set.add(ctin.ctin);
//     });
//   }

//   return Array.from(set);
// }

// // Helper function to get referer URL based on section
// function getRefererForSection(section) {
//   const refererMap = {
//     'B2B': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bcountersupplier',
//     'CDN': 'https://return.gst.gov.in/returns2/auth/gstr4a/cdncountersupplier',
//     'B2BA': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bacountersupplier',
//     'CNDA': 'https://return.gst.gov.in/returns2/auth/gstr4a/cndacountersupplier'
//   };
//   return refererMap[section] || 'https://return.gst.gov.in/returns2/auth/gstr4a';
// }

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha, year, quarter } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }

//   // Default to current period if not provided
//   const selectedYear = year || new Date().getFullYear().toString();
//   const selectedQuarter = quarter || 'Q1';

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

//     // Step 2: Fetch GST data with dynamic period
//     const gstHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns2/auth/gstr4a',
//       'Origin': 'https://return.gst.gov.in',
//       'Cookie': getSessionCookies()
//     };

//     // Generate dynamic return period
//     const rtn_prd = generateReturnPeriod(selectedYear, selectedQuarter);
//     const rtn_typ = 'GSTR4A';
//     const periodDisplayName = getPeriodDisplayName(selectedYear, selectedQuarter);

//     console.log(`Fetching data for period: ${rtn_prd} (${periodDisplayName})`);

//     // a) Form details
//     const formDetailsResp = await axios.get(
//       `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${rtn_prd}&rtn_typ=${rtn_typ}`,
//       { headers: gstHeaders }
//     );

//     // b) Section summary (B2B)
//     const secSummaryResp = await axios.get(
//       `https://return.gst.gov.in/returns2/auth/api/gstr4a/secsummary?rtn_prd=${rtn_prd}&sec_name=B2B`,
//       { headers: gstHeaders }
//     );

//     const sectionSummaryData = secSummaryResp.data || {};
//     const ctins = extractCtinsFromSecSummary(sectionSummaryData);

//     // c) Per CTIN invoice fetch for all sections: B2B, CDN, B2BA, CNDA
//     const sectionsToFetch = ['B2B', 'CDN', 'B2BA', 'CNDA'];

//     async function fetchPerCtin(ctin) {
//       const results = {};
//       for (const section of sectionsToFetch) {
//         try {
//           const refHeaders = {
//             ...gstHeaders,
//             'Referer': getRefererForSection(section)
//           };
//           const url = `https://return.gst.gov.in/returns2/auth/api/gstr4a/invoice?ctin=${encodeURIComponent(ctin)}&rtn_prd=${rtn_prd}&sec_name=${encodeURIComponent(section)}`;
//           const resp = await axios.get(url, { headers: refHeaders });
//           results[section] = resp.data;
//           storeSessionCookies(resp.headers['set-cookie'] || []);
//         } catch (e) {
//           results[section] = { error: true, details: e?.response?.data || e.message };
//         }
//       }
//       return { ctin, data: results };
//     }

//     const perCtinData = [];
//     for (const ctin of ctins) {
//       const item = await fetchPerCtin(ctin);
//       perCtinData.push(item);
//     }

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
//         message: 'Login successful, GST data fetched',
//         selectedPeriod: {
//           year: selectedYear,
//           quarter: selectedQuarter,
//           returnPeriod: rtn_prd,
//           displayName: periodDisplayName
//         },
//         formDetails: formDetailsResp.data,
//         sectionSummary: sectionSummaryData,
//         ctins,
//         perCtinData,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or GST data fetch failed',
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
//   'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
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

// // Helper function to generate return period based on financial year and quarter
// function generateReturnPeriod(financialYear, quarter) {
//   // Financial year format: "2024-25"
//   const startYear = financialYear.split('-')[0];
  
//   // Quarter mapping for GSTR 4A
//   const quarterToPeriod = {
//     'Q1': '13', // Apr-Jun
//     'Q2': '14', // Jul-Sep
//     'Q3': '15', // Oct-Dec
//     'Q4': '16'  // Jan-Mar
//   };
  
//   const period = quarterToPeriod[quarter];
  
//   // Generate period ID (this might need adjustment based on actual GST API format)
//   // Format appears to be: period + year (e.g., 162017)
//   return `${period}${startYear}`;
// }

// // Helper function to get period display name
// function getPeriodDisplayName(financialYear, quarter) {
//   const quarterNames = {
//     'Q1': 'Apr-Jun',
//     'Q2': 'Jul-Sep', 
//     'Q3': 'Oct-Dec',
//     'Q4': 'Jan-Mar'
//   };
  
//   return `${quarterNames[quarter]} ${financialYear}`;
// }

// // GET financial years
// router.get('/financial-years', (req, res) => {
//   try {
//     const currentDate = new Date();
//     const currentYear = currentDate.getFullYear();
//     const currentMonth = currentDate.getMonth() + 1; // JavaScript months are 0-indexed
    
//     // Determine current financial year
//     // Indian financial year runs from April to March
//     let currentFinancialYear;
//     if (currentMonth >= 4) {
//       // Apr-Dec: current FY is current year to next year
//       currentFinancialYear = `${currentYear}-${(currentYear + 1).toString().slice(-2)}`;
//     } else {
//       // Jan-Mar: current FY is previous year to current year
//       currentFinancialYear = `${currentYear - 1}-${currentYear.toString().slice(-2)}`;
//     }
    
//     const financialYears = [];
    
//     // Generate last 10 financial years
//     for (let i = 0; i < 10; i++) {
//       const year = currentYear - i;
//       const nextYear = year + 1;
//       const fyLabel = `${year}-${nextYear.toString().slice(-2)}`;
      
//       financialYears.push({
//         value: fyLabel,
//         label: fyLabel,
//         isCurrent: fyLabel === currentFinancialYear
//       });
//     }
    
//     res.json({ 
//       success: true, 
//       financialYears,
//       currentFinancialYear 
//     });
//   } catch (error) {
//     res.status(500).json({ error: 'Failed to fetch financial years' });
//   }
// });

// // GET quarters
// router.get('/quarters', (req, res) => {
//   try {
//     const quarters = [
//       {
//         value: 'Q1',
//         label: 'Quarter 1 (Apr - Jun)',
//         months: 'Apr-Jun'
//       },
//       {
//         value: 'Q2', 
//         label: 'Quarter 2 (Jul - Sep)',
//         months: 'Jul-Sep'
//       },
//       {
//         value: 'Q3',
//         label: 'Quarter 3 (Oct - Dec)', 
//         months: 'Oct-Dec'
//       },
//       {
//         value: 'Q4',
//         label: 'Quarter 4 (Jan - Mar)',
//         months: 'Jan-Mar'
//       }
//     ];
    
//     res.json({ success: true, quarters });
//   } catch (error) {
//     res.status(500).json({ error: 'Failed to fetch quarters' });
//   }
// });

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

// // Helper: Extract CTINs robustly
// function extractCtinsFromSecSummary(summary) {
//   const set = new Set();

//   if (Array.isArray(summary?.data?.cpty)) {
//     summary.data.cpty.forEach(item => {
//       if (item?.stin) set.add(item.stin);
//     });
//   }

//   if (Array.isArray(summary?.sec_dtls)) {
//     summary.sec_dtls.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.supplierSummary)) {
//     summary.supplierSummary.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.suppliers)) {
//     summary.suppliers.forEach(item => {
//       if (item?.ctin) set.add(item.ctin);
//     });
//   }
//   if (Array.isArray(summary?.ctin_list)) {
//     summary.ctin_list.forEach(ctin => {
//       if (typeof ctin === 'string') set.add(ctin);
//       if (ctin?.ctin) set.add(ctin.ctin);
//     });
//   }

//   return Array.from(set);
// }

// // Helper function to get referer URL based on section
// function getRefererForSection(section) {
//   const refererMap = {
//     'B2B': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bcountersupplier',
//     'CDN': 'https://return.gst.gov.in/returns2/auth/gstr4a/cdncountersupplier',
//     'B2BA': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bacountersupplier',
//     'CNDA': 'https://return.gst.gov.in/returns2/auth/gstr4a/cndacountersupplier'
//   };
//   return refererMap[section] || 'https://return.gst.gov.in/returns2/auth/gstr4a';
// }

// // POST login
// router.post('/login', async (req, res) => {
//   const { username, password, captcha, financialYear, quarter } = req.body;
//   if (!username || !password || !captcha) {
//     return res.status(400).json({ error: 'Missing username, password, or captcha' });
//   }

//   if (!financialYear || !quarter) {
//     return res.status(400).json({ error: 'Missing financial year or quarter' });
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

//     // Step 2: Fetch GST data with dynamic period
//     const gstHeaders = {
//       ...baseHeaders,
//       'Accept': 'application/json, text/plain, */*',
//       'Referer': 'https://return.gst.gov.in/returns2/auth/gstr4a',
//       'Origin': 'https://return.gst.gov.in',
//       'Cookie': getSessionCookies()
//     };

//     // Generate dynamic return period
//     const rtn_prd = generateReturnPeriod(financialYear, quarter);
//     const rtn_typ = 'GSTR4A';
//     const periodDisplayName = getPeriodDisplayName(financialYear, quarter);

//     console.log(`Fetching data for period: ${rtn_prd} (${periodDisplayName})`);

//     // a) Form details
//     const formDetailsResp = await axios.get(
//       `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${rtn_prd}&rtn_typ=${rtn_typ}`,
//       { headers: gstHeaders }
//     );

//     // b) Section summary (B2B)
//     const secSummaryResp = await axios.get(
//       `https://return.gst.gov.in/returns2/auth/api/gstr4a/secsummary?rtn_prd=${rtn_prd}&sec_name=B2B`,
//       { headers: gstHeaders }
//     );

//     const sectionSummaryData = secSummaryResp.data || {};
//     const ctins = extractCtinsFromSecSummary(sectionSummaryData);

//     // c) Per CTIN invoice fetch for all sections
//     const sectionsToFetch = ['B2B', 'CDN', 'B2BA', 'CNDA'];

//     async function fetchPerCtin(ctin) {
//       const results = {};
//       for (const section of sectionsToFetch) {
//         try {
//           const refHeaders = {
//             ...gstHeaders,
//             'Referer': getRefererForSection(section)
//           };
//           const url = `https://return.gst.gov.in/returns2/auth/api/gstr4a/invoice?ctin=${encodeURIComponent(ctin)}&rtn_prd=${rtn_prd}&sec_name=${encodeURIComponent(section)}`;
//           const resp = await axios.get(url, { headers: refHeaders });
//           results[section] = resp.data;
//           storeSessionCookies(resp.headers['set-cookie'] || []);
//         } catch (e) {
//           results[section] = { error: true, details: e?.response?.data || e.message };
//         }
//       }
//       return { ctin, data: results };
//     }

//     const perCtinData = [];
//     for (const ctin of ctins) {
//       const item = await fetchPerCtin(ctin);
//       perCtinData.push(item);
//     }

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
//         message: 'Login successful, GST data fetched',
//         selectedPeriod: {
//           financialYear,
//           quarter,
//           returnPeriod: rtn_prd,
//           displayName: periodDisplayName
//         },
//         formDetails: formDetailsResp.data,
//         sectionSummary: sectionSummaryData,
//         ctins,
//         perCtinData,
//         token
//       });

//   } catch (err) {
//     clearSessionCookies();
//     res.status(500).json({
//       error: 'Login or GST data fetch failed',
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
const JWT_EXPIRES_IN = '8h'; // Extended session time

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

// Helper function to generate return period based on financial year and quarter
function generateReturnPeriod(financialYear, quarter) {
  const startYear = financialYear.split('-')[0];
  
  const quarterToPeriod = {
    'Q1': '13', // Apr-Jun
    'Q2': '14', // Jul-Sep
    'Q3': '15', // Oct-Dec
    'Q4': '16'  // Jan-Mar
  };
  
  const period = quarterToPeriod[quarter];
  return `${period}${startYear}`;
}

// Helper function to get period display name
function getPeriodDisplayName(financialYear, quarter) {
  const quarterNames = {
    'Q1': 'Apr-Jun',
    'Q2': 'Jul-Sep', 
    'Q3': 'Oct-Dec',
    'Q4': 'Jan-Mar'
  };
  
  return `${quarterNames[quarter]} ${financialYear}`;
}

// GET financial years
router.get('/financial-years', (req, res) => {
  try {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    let currentFinancialYear;
    if (currentMonth >= 4) {
      currentFinancialYear = `${currentYear}-${(currentYear + 1).toString().slice(-2)}`;
    } else {
      currentFinancialYear = `${currentYear - 1}-${currentYear.toString().slice(-2)}`;
    }
    
    const financialYears = [];
    
    for (let i = 0; i < 10; i++) {
      const year = currentYear - i;
      const nextYear = year + 1;
      const fyLabel = `${year}-${nextYear.toString().slice(-2)}`;
      
      financialYears.push({
        value: fyLabel,
        label: fyLabel,
        isCurrent: fyLabel === currentFinancialYear
      });
    }
    
    res.json({ 
      success: true, 
      financialYears,
      currentFinancialYear 
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch financial years' });
  }
});

// GET quarters
router.get('/quarters', (req, res) => {
  try {
    const quarters = [
      {
        value: 'Q1',
        label: 'Quarter 1 (Apr - Jun)',
        months: 'Apr-Jun'
      },
      {
        value: 'Q2', 
        label: 'Quarter 2 (Jul - Sep)',
        months: 'Jul-Sep'
      },
      {
        value: 'Q3',
        label: 'Quarter 3 (Oct - Dec)', 
        months: 'Oct-Dec'
      },
      {
        value: 'Q4',
        label: 'Quarter 4 (Jan - Mar)',
        months: 'Jan-Mar'
      }
    ];
    
    res.json({ success: true, quarters });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch quarters' });
  }
});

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
    console.error('Captcha fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch captcha' });
  }
});

// Helper: Extract CTINs robustly
function extractCtinsFromSecSummary(summary) {
  const set = new Set();

  if (Array.isArray(summary?.data?.cpty)) {
    summary.data.cpty.forEach(item => {
      if (item?.stin) set.add(item.stin);
    });
  }

  if (Array.isArray(summary?.sec_dtls)) {
    summary.sec_dtls.forEach(item => {
      if (item?.ctin) set.add(item.ctin);
    });
  }
  if (Array.isArray(summary?.supplierSummary)) {
    summary.supplierSummary.forEach(item => {
      if (item?.ctin) set.add(item.ctin);
    });
  }
  if (Array.isArray(summary?.suppliers)) {
    summary.suppliers.forEach(item => {
      if (item?.ctin) set.add(item.ctin);
    });
  }
  if (Array.isArray(summary?.ctin_list)) {
    summary.ctin_list.forEach(ctin => {
      if (typeof ctin === 'string') set.add(ctin);
      if (ctin?.ctin) set.add(ctin.ctin);
    });
  }

  return Array.from(set);
}

// Helper function to get referer URL based on section
function getRefererForSection(section) {
  const refererMap = {
    'B2B': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bcountersupplier',
    'CDN': 'https://return.gst.gov.in/returns2/auth/gstr4a/cdncountersupplier',
    'B2BA': 'https://return.gst.gov.in/returns2/auth/gstr4a/b2bacountersupplier',
    'CNDA': 'https://return.gst.gov.in/returns2/auth/gstr4a/cndacountersupplier'
  };
  return refererMap[section] || 'https://return.gst.gov.in/returns2/auth/gstr4a';
}

// Fetch GST data (extracted from login for reuse)
async function fetchGSTData(financialYear, quarter) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://return.gst.gov.in/returns2/auth/gstr4a',
    'Origin': 'https://return.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  const rtn_prd = generateReturnPeriod(financialYear, quarter);
  const rtn_typ = 'GSTR4A';
  const periodDisplayName = getPeriodDisplayName(financialYear, quarter);

  console.log(`Fetching data for period: ${rtn_prd} (${periodDisplayName})`);

  // a) Form details
  const formDetailsResp = await axios.get(
    `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${rtn_prd}&rtn_typ=${rtn_typ}`,
    { headers: gstHeaders }
  );

  // b) Section summary (B2B)
  const secSummaryResp = await axios.get(
    `https://return.gst.gov.in/returns2/auth/api/gstr4a/secsummary?rtn_prd=${rtn_prd}&sec_name=B2B`,
    { headers: gstHeaders }
  );

  const sectionSummaryData = secSummaryResp.data || {};
  const ctins = extractCtinsFromSecSummary(sectionSummaryData);

  // c) Per CTIN invoice fetch for all sections
  const sectionsToFetch = ['B2B', 'CDN', 'B2BA', 'CNDA'];

  async function fetchPerCtin(ctin) {
    const results = {};
    for (const section of sectionsToFetch) {
      try {
        const refHeaders = {
          ...gstHeaders,
          'Referer': getRefererForSection(section)
        };
        const url = `https://return.gst.gov.in/returns2/auth/api/gstr4a/invoice?ctin=${encodeURIComponent(ctin)}&rtn_prd=${rtn_prd}&sec_name=${encodeURIComponent(section)}`;
        const resp = await axios.get(url, { headers: refHeaders });
        results[section] = resp.data;
        storeSessionCookies(resp.headers['set-cookie'] || []);
      } catch (e) {
        results[section] = { error: true, details: e?.response?.data || e.message };
      }
    }
    return { ctin, data: results };
  }

  const perCtinData = [];
  for (const ctin of ctins) {
    const item = await fetchPerCtin(ctin);
    perCtinData.push(item);
  }

  return {
    selectedPeriod: {
      financialYear,
      quarter,
      returnPeriod: rtn_prd,
      displayName: periodDisplayName
    },
    formDetails: formDetailsResp.data,
    sectionSummary: sectionSummaryData,
    ctins,
    perCtinData
  };
}

// POST login
router.post('/login', async (req, res) => {
  const { username, password, captcha, financialYear, quarter } = req.body;
  if (!username || !password || !captcha) {
    return res.status(400).json({ error: 'Missing username, password, or captcha' });
  }

  if (!financialYear || !quarter) {
    return res.status(400).json({ error: 'Missing financial year or quarter' });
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

    console.log('Login successful, fetching GST data...');

    // Step 2: Fetch GST data
    const gstData = await fetchGSTData(financialYear, quarter);

    // Step 3: Create JWT with extended expiry
    const jwtPayload = { 
      username, 
      loginTime: Date.now(),
      sessionCookies: getSessionCookies()
    };
    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // Step 4: Respond
    res
      .cookie('jwt', token, {
        httpOnly: true,
        maxAge: 8 * 60 * 60 * 1000, // 8 hours
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
      })
      .json({
        success: true,
        message: 'Login successful, GST data fetched',
        ...gstData,
        token
      });

  } catch (err) {
    console.error('Login error:', err);
    clearSessionCookies();
    res.status(500).json({
      error: 'Login or GST data fetch failed',
      details: err?.response?.data || err.message
    });
  }
});

// POST fetch data for authenticated users
router.post('/fetch-data', verifyJWT, async (req, res) => {
  const { financialYear, quarter } = req.body;
  
  if (!financialYear || !quarter) {
    return res.status(400).json({ error: 'Missing financial year or quarter' });
  }

  try {
    // Restore session cookies from JWT payload if available
    if (req.user.sessionCookies) {
      storeSessionCookies(req.user.sessionCookies);
    }

    const gstData = await fetchGSTData(financialYear, quarter);
    
    res.json({
      success: true,
      message: 'GST data fetched successfully',
      ...gstData
    });

  } catch (err) {
    console.error('Data fetch error:', err);
    res.status(500).json({
      error: 'Failed to fetch GST data',
      details: err?.response?.data || err.message
    });
  }
});

// Protected profile route
router.get('/profile', verifyJWT, async (req, res) => {
  try {
    res.json({
      success: true,
      user: {
        username: req.user.username,
        loginTime: req.user.loginTime
      },
      message: 'Profile fetched successfully'
    });
  } catch (error) {
    res.status(500).json({ error: 'Profile fetch failed.' });
  }
});

// Logout route
router.post('/logout', verifyJWT, (req, res) => {
  try {
    clearSessionCookies();
    res.clearCookie('jwt');
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

module.exports = router;
