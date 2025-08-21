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
const JWT_EXPIRES_IN = '8h';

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

// Helper function to generate return periods
function generateReturnPeriods() {
  const periods = [];
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;

  for (let i = 0; i < 24; i++) {
    const date = new Date(currentYear, currentMonth - 1 - i, 1);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const periodId = `${month}${year}`;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                       'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const displayName = `${monthNames[date.getMonth()]} ${year}`;
    
    periods.push({
      id: periodId,
      display: displayName,
      month: month,
      year: year,
      isCurrent: i === 0
    });
  }
  
  return periods;
}

// GET return periods
router.get('/periods', (req, res) => {
  try {
    const periods = generateReturnPeriods();
    res.json({ 
      success: true, 
      periods,
      currentPeriod: periods[0]
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch periods' });
  }
});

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

// Helper: Get GSTIN from session/user data
async function getGSTIN() {
  // You'll need to implement this based on how you store GSTIN
  // For now, returning a placeholder - replace with actual implementation
  return '08BDTPR0907C1ZG'; // This should come from authenticated user data
}

// Helper: Fetch TDS/TCS data (different API pattern)
async function fetchTaxData(rtn_prd, endpoint) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://return.gst.gov.in/returns2/auth/gstr2a',
    'Origin': 'https://return.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  try {
    const response = await axios.get(
      `https://return.gst.gov.in/returns/auth/api/gstr2a/${endpoint}?rtn_prd=${rtn_prd}`,
      { headers: gstHeaders }
    );

    storeSessionCookies(response.headers['set-cookie'] || []);
    return { success: true, data: response.data?.data || [] };
  } catch (error) {
    console.error(`Error fetching ${endpoint} data:`, error.message);
    return { success: false, error: error.message, data: [] };
  }
}

// Helper: Fetch IMPG/IMPGSEZ data (requires GSTIN)
async function fetchImportData(rtn_prd, endpoint, gstin) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://return.gst.gov.in/returns2/auth/gstr2a',
    'Origin': 'https://return.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  try {
    const response = await axios.get(
      `https://return.gst.gov.in/returns/auth/api/gstr2a/${endpoint}?gstin=${gstin}&rtn_prd=${rtn_prd}`,
      { headers: gstHeaders }
    );

    storeSessionCookies(response.headers['set-cookie'] || []);
    return { success: true, data: response.data?.data || [] };
  } catch (error) {
    console.error(`Error fetching ${endpoint} data:`, error.message);
    return { success: false, error: error.message, data: [] };
  }
}

// Enhanced Helper: Get section data (handles different API patterns)
async function fetchSectionData(rtn_prd, section_name, gstin = null) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://return.gst.gov.in/returns2/auth/gstr2a',
    'Origin': 'https://return.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  try {
    // Handle special cases for different API patterns
    switch (section_name) {
      case 'TDS':
        return await fetchTaxData(rtn_prd, 'tds');
      case 'TDSA':
        return await fetchTaxData(rtn_prd, 'tdsa');
      case 'TCS':
        return await fetchTaxData(rtn_prd, 'tcs');
      case 'IMPG':
        return await fetchImportData(rtn_prd, 'impg', gstin);
      case 'IMPGSEZ':
        return await fetchImportData(rtn_prd, 'impgsez', gstin);
      default:
        // Handle CTIN-based sections (B2B, B2BA, CDN, CDNA, ECOM, ECOMA, ISD, ISDA)
        break;
    }

    // First get CTINs for the section
    const ctinResponse = await axios.get(
      `https://return.gst.gov.in/returns/auth/api/gstr2a/ctin?rtn_prd=${rtn_prd}&section_name=${section_name}`,
      { headers: gstHeaders }
    );

    const ctinData = ctinResponse.data;
    storeSessionCookies(ctinResponse.headers['set-cookie'] || []);

    // If we have CTINs, fetch detailed data
    if (ctinData && ctinData.data && ctinData.data.length > 0) {
      const detailedData = [];
      
      for (const ctinInfo of ctinData.data) {
        try {
          const detailResponse = await axios.get(
            `https://return.gst.gov.in/returns/auth/api/gstr2a/details?rtn_prd=${rtn_prd}&section_name=${section_name}&ctin=${ctinInfo.ctin}`,
            { headers: gstHeaders }
          );
          
          if (detailResponse.data && detailResponse.data.data) {
            detailedData.push({
              ctin: ctinInfo.ctin,
              ...detailResponse.data.data
            });
          }
          storeSessionCookies(detailResponse.headers['set-cookie'] || []);
        } catch (detailError) {
          console.error(`Error fetching details for ${ctinInfo.ctin}:`, detailError.message);
        }
      }
      
      return { success: true, data: detailedData, summary: ctinData };
    }
    
    return { success: true, data: [], summary: ctinData };
  } catch (error) {
    console.error(`Error fetching ${section_name} data:`, error.message);
    return { success: false, error: error.message, data: [] };
  }
}

// POST login and fetch GSTR2A data
router.post('/login', async (req, res) => {
  const { username, password, captcha, returnPeriod } = req.body;
  
  if (!username || !password || !captcha) {
    return res.status(400).json({ error: 'Missing username, password, or captcha' });
  }

  if (!returnPeriod) {
    return res.status(400).json({ error: 'Missing return period' });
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

    console.log('Attempting login for user:', username);

    const loginResp = await axios.post(
      'https://services.gst.gov.in/services/authenticate',
      { username, password, captcha },
      { headers: loginHeaders, withCredentials: true }
    );

    storeSessionCookies(loginResp.headers['set-cookie'] || []);
    const data = loginResp.data;

    if (!data || (data.status_cd !== '1' && !getSessionCookies().includes('AuthToken='))) {
      clearSessionCookies();
      return res.status(401).json({ error: data?.message || 'Login failed' });
    }

    console.log('Login successful, fetching GSTR2A data...');

    // Step 2: Get form details and GSTIN
    const gstHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://return.gst.gov.in/returns2/auth/gstr2a',
      'Origin': 'https://return.gst.gov.in',
      'Cookie': getSessionCookies()
    };

    const formDetailsResp = await axios.get(
      `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${returnPeriod}&rtn_typ=GSTR2A`,
      { headers: gstHeaders }
    );

    storeSessionCookies(formDetailsResp.headers['set-cookie'] || []);
    
    // Get GSTIN for import-related sections
    const gstin = await getGSTIN(); // Implement this function based on your requirements

    // Step 3: Fetch all sections data (expanded list)
    const sections = [
      'B2B', 'B2BA', 'CDN', 'CDNA', 'ECOM', 'ECOMA', 
      'ISD', 'ISDA', 'TDS', 'TDSA', 'TCS', 'IMPG', 'IMPGSEZ'
    ];
    const sectionResults = {};
    const errors = [];

    console.log(`Fetching data for ${sections.length} sections...`);

    for (const section of sections) {
      console.log(`Fetching ${section} data...`);
      const sectionResult = await fetchSectionData(returnPeriod, section, gstin);
      
      if (sectionResult.success) {
        sectionResults[section] = sectionResult.data;
        console.log(`${section}: ${sectionResult.data.length} records fetched`);
      } else {
        errors.push(`${section}: ${sectionResult.error}`);
        sectionResults[section] = [];
        console.error(`${section} fetch failed:`, sectionResult.error);
      }
    }

    // Step 4: Create JWT with extended expiry
    const jwtPayload = { 
      username, 
      loginTime: Date.now(),
      sessionCookies: getSessionCookies(),
      gstin // Store GSTIN in JWT for future requests
    };
    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // Step 5: Format response
    const periods = generateReturnPeriods();
    const selectedPeriod = periods.find(p => p.id === returnPeriod) || periods[0];

    const response = {
      success: true,
      message: 'Login successful, GSTR2A data fetched',
      selectedPeriod: {
        ...selectedPeriod,
        returnPeriod
      },
      formDetails: formDetailsResp.data,
      sectionsData: sectionResults,
      errors,
      token,
      gstin,
      summary: {
        totalSections: sections.length,
        sectionsWithData: Object.keys(sectionResults).filter(key => sectionResults[key].length > 0).length,
        totalRecords: Object.values(sectionResults).reduce((sum, arr) => sum + arr.length, 0)
      }
    };

    console.log('Response summary:', response.summary);

    res
      .cookie('jwt', token, {
        httpOnly: true,
        maxAge: 8 * 60 * 60 * 1000,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
      })
      .json(response);

  } catch (err) {
    console.error('Login error:', err);
    clearSessionCookies();
    res.status(500).json({
      error: 'Login or GSTR2A data fetch failed',
      details: err?.response?.data || err.message
    });
  }
});

// POST fetch data for different period (authenticated users)
router.post('/fetch-data', verifyJWT, async (req, res) => {
  const { returnPeriod } = req.body;
  
  if (!returnPeriod) {
    return res.status(400).json({ error: 'Missing return period' });
  }

  try {
    // Restore session cookies from JWT payload if available
    if (req.user.sessionCookies) {
      storeSessionCookies(req.user.sessionCookies);
    }

    console.log(`Fetching GSTR2A data for period: ${returnPeriod}`);

    // Get form details
    const gstHeaders = {
      ...baseHeaders,
      'Accept': 'application/json, text/plain, */*',
      'Referer': 'https://return.gst.gov.in/returns2/auth/gstr2a',
      'Origin': 'https://return.gst.gov.in',
      'Cookie': getSessionCookies()
    };

    const formDetailsResp = await axios.get(
      `https://return.gst.gov.in/returns/auth/api/formdetails?rtn_prd=${returnPeriod}&rtn_typ=GSTR2A`,
      { headers: gstHeaders }
    );

    storeSessionCookies(formDetailsResp.headers['set-cookie'] || []);

    // Get GSTIN from JWT or fetch again
    const gstin = req.user.gstin || await getGSTIN();

    // Fetch all sections data (expanded list)
    const sections = [
      'B2B', 'B2BA', 'CDN', 'CDNA', 'ECOM', 'ECOMA', 
      'ISD', 'ISDA', 'TDS', 'TDSA', 'TCS', 'IMPG', 'IMPGSEZ'
    ];
    const sectionResults = {};
    const errors = [];

    for (const section of sections) {
      console.log(`Fetching ${section} data...`);
      const sectionResult = await fetchSectionData(returnPeriod, section, gstin);
      
      if (sectionResult.success) {
        sectionResults[section] = sectionResult.data;
        console.log(`${section}: ${sectionResult.data.length} records fetched`);
      } else {
        errors.push(`${section}: ${sectionResult.error}`);
        sectionResults[section] = [];
      }
    }

    // Format response
    const periods = generateReturnPeriods();
    const selectedPeriod = periods.find(p => p.id === returnPeriod) || periods[0];

    const response = {
      success: true,
      message: 'GSTR2A data fetched successfully',
      selectedPeriod: {
        ...selectedPeriod,
        returnPeriod
      },
      formDetails: formDetailsResp.data,
      sectionsData: sectionResults,
      errors,
      gstin,
      summary: {
        totalSections: sections.length,
        sectionsWithData: Object.keys(sectionResults).filter(key => sectionResults[key].length > 0).length,
        totalRecords: Object.values(sectionResults).reduce((sum, arr) => sum + arr.length, 0)
      }
    };

    res.json(response);

  } catch (err) {
    console.error('Data fetch error:', err);
    res.status(500).json({
      error: 'Failed to fetch GSTR2A data',
      details: err?.response?.data || err.message
    });
  }
});

// GET specific section data
router.get('/section/:sectionName', verifyJWT, async (req, res) => {
  const { sectionName } = req.params;
  const { returnPeriod } = req.query;
  
  if (!returnPeriod) {
    return res.status(400).json({ error: 'Missing return period' });
  }

  const validSections = [
    'B2B', 'B2BA', 'CDN', 'CDNA', 'ECOM', 'ECOMA', 
    'ISD', 'ISDA', 'TDS', 'TDSA', 'TCS', 'IMPG', 'IMPGSEZ'
  ];

  if (!validSections.includes(sectionName.toUpperCase())) {
    return res.status(400).json({ error: 'Invalid section name' });
  }

  try {
    // Restore session cookies from JWT payload if available
    if (req.user.sessionCookies) {
      storeSessionCookies(req.user.sessionCookies);
    }

    const gstin = req.user.gstin || await getGSTIN();
    const sectionResult = await fetchSectionData(returnPeriod, sectionName.toUpperCase(), gstin);

    if (sectionResult.success) {
      res.json({
        success: true,
        section: sectionName.toUpperCase(),
        returnPeriod,
        data: sectionResult.data,
        recordCount: sectionResult.data.length
      });
    } else {
      res.status(500).json({
        success: false,
        error: `Failed to fetch ${sectionName} data`,
        details: sectionResult.error
      });
    }

  } catch (err) {
    console.error(`Section ${sectionName} fetch error:`, err);
    res.status(500).json({
      error: `Failed to fetch ${sectionName} data`,
      details: err?.response?.data || err.message
    });
  }
});

// Protected profile route
router.get('/profile', verifyJWT, (req, res) => {
  try {
    res.json({
      success: true,
      user: {
        username: req.user.username,
        loginTime: req.user.loginTime,
        gstin: req.user.gstin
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
