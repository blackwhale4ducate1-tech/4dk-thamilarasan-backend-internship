import UAParser from 'ua-parser-js';

/**
 * Extract browser, OS, and device type from User-Agent string
 * @param {string} uaString User-Agent header string
 * @returns {object} { browser, os, deviceType }
 */
export const parseUserAgent = (uaString) => {
  if (!uaString) {
    return {
      browser: 'Unknown',
      os: 'Unknown',
      deviceType: 'desktop',
    };
  }

  try {
    const parser = new UAParser(uaString);
    const result = parser.getResult();

    // Mapping: UAParser returns undefined for standard desktop type
    const deviceType = result.device.type || 'desktop';
    const browser = result.browser.name || 'Unknown';
    const os = result.os.name || 'Unknown';

    return {
      browser,
      os,
      deviceType,
    };
  } catch (error) {
    return {
      browser: 'Unknown',
      os: 'Unknown',
      deviceType: 'desktop',
    };
  }
};

export default {
  parseUserAgent,
};
