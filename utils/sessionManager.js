// // utils/sessionManager.js

// let cookies = [];

// /**
//  * Stores cookies in structured format.
//  */
// function storeSessionCookies(newCookies = []) {
//   if (!Array.isArray(newCookies)) return;

//   newCookies.forEach(raw => {
//     const [cookiePart, ...attrs] = raw.split(';').map(s => s.trim());
//     const [name, value] = cookiePart.split('=');
//     if (!name || typeof value === 'undefined') return;

//     const cookieObj = {
//       name,
//       value,
//       domain: null,
//       path: '/',
//       expires: 'Session',
//       httpOnly: false,
//       secure: false
//     };

//     attrs.forEach(attr => {
//       const l = attr.toLowerCase();
//       if (l === 'httponly') cookieObj.httpOnly = true;
//       if (l === 'secure') cookieObj.secure = true;
//       if (l.startsWith('domain=')) cookieObj.domain = attr.substring(7);
//       if (l.startsWith('path=')) cookieObj.path = attr.substring(5);
//       if (l.startsWith('expires=')) cookieObj.expires = attr.substring(8);
//     });

//     // Remove any existing cookie of same name
//     cookies = cookies.filter(c => c.name !== cookieObj.name);
//     cookies.push(cookieObj);
//   });
// }

// /**
//  * Returns all cookies as a 'name=value; name2=value2' string
//  */
// function getSessionCookies() {
//   return cookies.map(c => `${c.name}=${c.value}`).join('; ');
// }

// /**
//  * Returns detailed cookies (array of objects)
//  */
// function getSessionCookiesDetailed() {
//   return cookies;
// }

// /**
//  * Clears all stored cookies
//  */
// function clearSessionCookies() {
//   cookies = [];
// }

// module.exports = {
//   storeSessionCookies,
//   getSessionCookies,
//   getSessionCookiesDetailed,
//   clearSessionCookies
// };
// utils/sessionManager.js

let cookies = [];

/**
 * Stores cookies in structured format.
 */
function storeSessionCookies(newCookies = []) {
  if (!Array.isArray(newCookies)) return;

  newCookies.forEach(raw => {
    const [cookiePart, ...attrs] = raw.split(';').map(s => s.trim());
    const [name, value] = cookiePart.split('=');
    if (!name || typeof value === 'undefined') return;

    const cookieObj = {
      name,
      value,
      domain: null,
      path: '/',
      expires: 'Session',
      httpOnly: false,
      secure: false
    };

    attrs.forEach(attr => {
      const l = attr.toLowerCase();
      if (l === 'httponly') cookieObj.httpOnly = true;
      if (l === 'secure') cookieObj.secure = true;
      if (l.startsWith('domain=')) cookieObj.domain = attr.substring(7);
      if (l.startsWith('path=')) cookieObj.path = attr.substring(5);
      if (l.startsWith('expires=')) cookieObj.expires = attr.substring(8);
    });

    // Remove any existing cookie of same name
    cookies = cookies.filter(c => c.name !== cookieObj.name);
    cookies.push(cookieObj);
  });
}

/**
 * Returns all cookies as a 'name=value; name2=value2' string
 */
function getSessionCookies() {
  return cookies.map(c => `${c.name}=${c.value}`).join('; ');
}

/**
 * Returns detailed cookies (array of objects)
 */
function getSessionCookiesDetailed() {
  return cookies;
}

/**
 * Clears all stored cookies
 */
function clearSessionCookies() {
  cookies = [];
}

module.exports = {
  storeSessionCookies,
  getSessionCookies,
  getSessionCookiesDetailed,
  clearSessionCookies
};
