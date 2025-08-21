const fetch = (...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args));

let captchaSession = null;

exports.getCaptcha = async (req, res) => {
  try {
    const rnd = Math.random();
    const captchaRes = await fetch(`https://services.gst.gov.in/services/captcha?rnd=${rnd}`);
    const buffer = await captchaRes.buffer();
    const cookies = captchaRes.headers.get("set-cookie");
    captchaSession = cookies.split(";")[0];

    res.set("Content-Type", "image/png");
    res.set("Set-Cookie", captchaSession);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch CAPTCHA" });
  }
};

exports.searchTaxpayer = async (req, res) => {
  const { gstin, captcha, fy = "2025" } = req.body; // Default FY 2025

  if (!captchaSession) return res.status(400).json({ error: "No CAPTCHA session available" });

  try {
    // Fetch taxpayer details
    const taxpayerRes = await fetch("https://services.gst.gov.in/services/api/search/taxpayerDetails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: captchaSession,
      },
      body: JSON.stringify({ gstin, captcha }),
    });
    const taxpayerResult = await taxpayerRes.json();
    if (taxpayerResult.error) {
      return res.status(400).json({ error: taxpayerResult.error });
    }

    // Fetch return details
    const returnRes = await fetch("https://services.gst.gov.in/services/api/search/taxpayerReturnDetails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: captchaSession,
      },
      body: JSON.stringify({ gstin, fy }),
    });
    const returnResult = await returnRes.json();

    // Fetch profile preferences/details
    const profileRes = await fetch(`https://services.gst.gov.in/services/api/search/taxpayerProfileDetails?fy=${fy}&gstin=${gstin}`, {
      headers: {
        // If needed, add cookies or auth headers here
        Cookie: captchaSession,
      },
    });
    const profileResult = await profileRes.json();

    if (returnResult.error) {
      return res.json({
        taxpayerDetails: taxpayerResult,
        returnDetails: null,
        profileDetails: profileResult.data || null,
        returnError: returnResult.error,
      });
    }

    // Send all combined results
    res.json({
      taxpayerDetails: taxpayerResult,
      returnDetails: returnResult,
      profileDetails: profileResult.data || null,
    });

  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
};


