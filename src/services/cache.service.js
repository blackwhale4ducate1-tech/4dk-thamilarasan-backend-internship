import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';

const CACHE_PREFIX = 'url:';
const DEFAULT_TTL = 3600; // 1 hour (3600 seconds)

/**
 * Get long URL from cache
 * @param {string} shortCode Slug
 * @returns {Promise<string|null>} Target longUrl or null
 */
export const getUrlFromCache = async (shortCode) => {
  try {
    if (redisClient.isReady) {
      const url = await redisClient.get(CACHE_PREFIX + shortCode);
      if (url) {
        logger.debug(`Cache Hit for shortCode: ${shortCode}`);
        return url;
      }
    }
  } catch (error) {
    logger.error('Redis cache get failed:', error);
  }
  return null;
};

/**
 * Set long URL in cache
 * @param {string} shortCode Slug
 * @param {string} longUrl Long URL destination
 * @param {number} [ttl=3600] Time-to-live in seconds
 */
export const setUrlInCache = async (shortCode, longUrl, ttl = DEFAULT_TTL) => {
  try {
    if (redisClient.isReady) {
      await redisClient.set(CACHE_PREFIX + shortCode, longUrl, {
        EX: ttl,
      });
      logger.debug(`Cache Set for shortCode: ${shortCode}`);
    }
  } catch (error) {
    logger.error('Redis cache set failed:', error);
  }
};

/**
 * Invalidate cache for a given shortCode
 * @param {string} shortCode Slug
 */
export const deleteUrlFromCache = async (shortCode) => {
  try {
    if (redisClient.isReady) {
      await redisClient.del(CACHE_PREFIX + shortCode);
      logger.debug(`Cache Delete for shortCode: ${shortCode}`);
    }
  } catch (error) {
    logger.error('Redis cache delete failed:', error);
  }
};

export default {
  getUrlFromCache,
  setUrlInCache,
  deleteUrlFromCache,
};
