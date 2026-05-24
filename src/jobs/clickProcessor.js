import clickQueue from '../config/bull.js';
import Click from '../models/Click.model.js';
import { lookupIp } from '../utils/geoip.js';
import { parseUserAgent } from '../utils/userAgent.js';
import logger from '../utils/logger.js';

// Register background job processor on the click queue
clickQueue.process(async (job) => {
  const { urlId, ip, userAgent, referrer, timestamp } = job.data;

  try {
    logger.debug(`Processing click event job for URL ID: ${urlId}`);

    // Geolocation parsing
    const geo = lookupIp(ip);

    // Browser and OS parsing
    const ua = parseUserAgent(userAgent);

    // Persist Click statistics
    await Click.create({
      urlId,
      ip: ip || 'Unknown',
      referrer: referrer || 'direct',
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      country: geo.country,
      browser: ua.browser,
      os: ua.os,
      deviceType: ua.deviceType,
    });

    logger.debug(`Click stats successfully saved for URL ID: ${urlId}`);
  } catch (error) {
    logger.error(`Error processing click statistics job for URL ID: ${urlId}:`, error);
    throw error; // Re-throw to allow Bull to attempt retries or log failure
  }
});

logger.info('Bull Queue click processor worker listening...');
