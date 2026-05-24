import geoip from 'geoip-lite';

/**
 * Perform geolocation lookup on an IP address
 * @param {string} ip Client IP Address
 * @returns {object} Geolocation data: { country, region, city }
 */
export const lookupIp = (ip) => {
  // Standardize local development IPs to return a mock country for testing
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
    return {
      country: 'US', // Mock United States for local dev analytics testing
      region: 'CA',
      city: 'Localhost',
    };
  }

  try {
    const geo = geoip.lookup(ip);
    if (!geo) {
      return {
        country: 'Unknown',
        region: 'Unknown',
        city: 'Unknown',
      };
    }

    return {
      country: geo.country || 'Unknown',
      region: geo.region || 'Unknown',
      city: geo.city || 'Unknown',
    };
  } catch (error) {
    return {
      country: 'Unknown',
      region: 'Unknown',
      city: 'Unknown',
    };
  }
};

export default {
  lookupIp,
};
