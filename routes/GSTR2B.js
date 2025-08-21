// routes/gstr2b.js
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
  'Connection': 'keep-alive',
  'Content-Type': 'application/json'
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

// Helper function to generate return periods and financial years
function generateReturnPeriods() {
  const periods = [];
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;

  // Generate periods for current and previous 24 months
  for (let i = 0; i < 24; i++) {
    const date = new Date(currentYear, currentMonth - 1 - i, 1);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const periodId = `${month}${year}`;
    
    // Calculate financial year
    const fyStartYear = date.getMonth() >= 3 ? year : year - 1;
    const fyEndYear = fyStartYear + 1;
    const financialYear = `${fyStartYear}-${String(fyEndYear).slice(-2)}`;
    
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                       'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const displayName = `${monthNames[date.getMonth()]} ${year}`;
    
    periods.push({
      id: periodId,
      display: displayName,
      month: month,
      year: year,
      financialYear: financialYear,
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

// Helper: Get GSTR2B user details
async function fetchUserDetails(rtnprd, fy) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://gstr2b.gst.gov.in/gstr2b/auth/gstr2b/summary',
    'Origin': 'https://gstr2b.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  try {
    const response = await axios.get(
      `https://gstr2b.gst.gov.in/gstr2b/auth/api/gstr2b/getuserdtls?rtnprd=${rtnprd}&fy=${fy}`,
      { headers: gstHeaders }
    );

    storeSessionCookies(response.headers['set-cookie'] || []);
    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error fetching user details:', error.message);
    return { success: false, error: error.message };
  }
}

// Helper: Get GSTR2B data
async function fetchGSTR2BData(rtnprd) {
  const gstHeaders = {
    ...baseHeaders,
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://gstr2b.gst.gov.in/gstr2b/auth/gstr2b/summary',
    'Origin': 'https://gstr2b.gst.gov.in',
    'Cookie': getSessionCookies()
  };

  try {
    const response = await axios.get(
      `https://gstr2b.gst.gov.in/gstr2b/auth/api/gstr2b/getdata?rtnprd=${rtnprd}`,
      { headers: gstHeaders }
    );

    storeSessionCookies(response.headers['set-cookie'] || []);
    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error fetching GSTR2B data:', error.message);
    return { success: false, error: error.message };
  }
}

// POST login and fetch GSTR2B data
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

    console.log('Login successful, fetching GSTR2B data...');

    // Find the period details for financial year calculation
    const periods = generateReturnPeriods();
    const selectedPeriod = periods.find(p => p.id === returnPeriod) || periods[0];

    // Step 2: Get user details
    const userDetailsResult = await fetchUserDetails(returnPeriod, selectedPeriod.financialYear);
    if (!userDetailsResult.success) {
      console.error('Failed to fetch user details:', userDetailsResult.error);
    }

    // Step 3: Get GSTR2B data
    const gstr2bDataResult = await fetchGSTR2BData(returnPeriod);
    if (!gstr2bDataResult.success) {
      console.error('Failed to fetch GSTR2B data:', gstr2bDataResult.error);
      return res.status(500).json({ error: 'Failed to fetch GSTR2B data', details: gstr2bDataResult.error });
    }

    // Step 4: Process and structure the data
    const gstr2bData = gstr2bDataResult.data.data || {};
    const processedData = {
      userDetails: userDetailsResult.success ? userDetailsResult.data : null,
      summary: {
        itcSummary: gstr2bData.itcsumm || {},
        counterpartySummary: gstr2bData.cpsumm || {},
        gstin: gstr2bData.gstin || '',
        returnPeriod: gstr2bData.rtnprd || returnPeriod,
        generatedDate: gstr2bData.gendt || '',
        version: gstr2bData.version || '1.0'
      },
      documentsData: gstr2bData.docdata || {},
      checksum: gstr2bDataResult.data.chksum || ''
    };

    // Step 5: Create JWT with extended expiry
    const jwtPayload = { 
      username, 
      loginTime: Date.now(),
      sessionCookies: getSessionCookies(),
      gstin: gstr2bData.gstin || ''
    };
    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // Step 6: Format response
    const response = {
      success: true,
      message: 'Login successful, GSTR2B data fetched',
      selectedPeriod: {
        ...selectedPeriod,
        returnPeriod
      },
      gstr2bData: processedData,
      token,
      summary: {
        totalB2BSuppliers: gstr2bData.docdata?.b2b?.length || 0,
        totalB2BInvoices: gstr2bData.docdata?.b2b?.reduce((sum, supplier) => sum + (supplier.inv?.length || 0), 0) || 0,
        totalITCAmount: calculateTotalITC(gstr2bData.itcsumm),
        totalTaxableValue: calculateTotalTaxableValue(gstr2bData.cpsumm)
      }
    };

    console.log('GSTR2B data fetched successfully:', response.summary);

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
      error: 'Login or GSTR2B data fetch failed',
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

    console.log(`Fetching GSTR2B data for period: ${returnPeriod}`);

    // Find the period details for financial year calculation
    const periods = generateReturnPeriods();
    const selectedPeriod = periods.find(p => p.id === returnPeriod) || periods[0];

    // Get user details
    const userDetailsResult = await fetchUserDetails(returnPeriod, selectedPeriod.financialYear);
    
    // Get GSTR2B data
    const gstr2bDataResult = await fetchGSTR2BData(returnPeriod);
    if (!gstr2bDataResult.success) {
      return res.status(500).json({ error: 'Failed to fetch GSTR2B data', details: gstr2bDataResult.error });
    }

    // Process and structure the data
    const gstr2bData = gstr2bDataResult.data.data || {};
    const processedData = {
      userDetails: userDetailsResult.success ? userDetailsResult.data : null,
      summary: {
        itcSummary: gstr2bData.itcsumm || {},
        counterpartySummary: gstr2bData.cpsumm || {},
        gstin: gstr2bData.gstin || '',
        returnPeriod: gstr2bData.rtnprd || returnPeriod,
        generatedDate: gstr2bData.gendt || '',
        version: gstr2bData.version || '1.0'
      },
      documentsData: gstr2bData.docdata || {},
      checksum: gstr2bDataResult.data.chksum || ''
    };

    // Format response
    const response = {
      success: true,
      message: 'GSTR2B data fetched successfully',
      selectedPeriod: {
        ...selectedPeriod,
        returnPeriod
      },
      gstr2bData: processedData,
      summary: {
        totalB2BSuppliers: gstr2bData.docdata?.b2b?.length || 0,
        totalB2BInvoices: gstr2bData.docdata?.b2b?.reduce((sum, supplier) => sum + (supplier.inv?.length || 0), 0) || 0,
        totalITCAmount: calculateTotalITC(gstr2bData.itcsumm),
        totalTaxableValue: calculateTotalTaxableValue(gstr2bData.cpsumm)
      }
    };

    res.json(response);

  } catch (err) {
    console.error('Data fetch error:', err);
    res.status(500).json({
      error: 'Failed to fetch GSTR2B data',
      details: err?.response?.data || err.message
    });
  }
});

// Helper functions for calculations
function calculateTotalITC(itcsumm) {
  if (!itcsumm?.itcavl?.nonrevsup) return 0;
  const nonrevsup = itcsumm.itcavl.nonrevsup;
  return (nonrevsup.sgst || 0) + (nonrevsup.cgst || 0) + (nonrevsup.igst || 0) + (nonrevsup.cess || 0);
}

function calculateTotalTaxableValue(cpsumm) {
  if (!cpsumm?.b2b) return 0;
  return cpsumm.b2b.reduce((sum, supplier) => sum + (supplier.txval || 0), 0);
}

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
