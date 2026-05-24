import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import ApiResponse from '../utils/apiResponse.js';

let store;

try {
  if (redisClient.isReady && process.env.NODE_ENV !== 'test') {
    store = new RedisStore({
      sendCommand: (...args) => redisClient.sendCommand(...args),
      prefix: 'rl:shortener:',
    });
  } else {
    logger.warn('Redis client is not ready. Rate limiter is falling back to memory store.');
  }
} catch (error) {
  logger.error('Error initializing Redis rate-limit store for shortener:', error);
}

// Global API rate limit: 100 requests per 15 minutes
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  store: store,
  handler: (req, res, next, options) => {
    return ApiResponse.error(res, 'Too many requests. Please slow down.', 429);
  },
  skip: () => process.env.NODE_ENV === 'test',
});

// Stricter URL creation rate limit: 20 links created per 15 minutes
export const urlCreationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: store,
  handler: (req, res, next, options) => {
    return ApiResponse.error(res, 'Too many URL creations. Limit is 20 per 15 minutes.', 429);
  },
  skip: () => process.env.NODE_ENV === 'test',
});

export default {
  apiRateLimiter,
  urlCreationLimiter,
};
