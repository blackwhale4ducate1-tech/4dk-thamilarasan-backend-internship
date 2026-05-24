import shortenerService from '../services/shortener.service.js';
import cacheService from '../services/cache.service.js';
import Url from '../models/Url.model.js';
import Click from '../models/Click.model.js';
import clickQueue from '../config/bull.js';
import config from '../config/env.js';
import ApiResponse from '../utils/apiResponse.js';
import Joi from 'joi';

// Joi Request Schemas
export const createUrlSchema = {
  body: Joi.object().keys({
    longUrl: Joi.string().uri().required(),
    customSlug: Joi.string().pattern(/^[a-zA-Z0-9-_]+$/).min(3).max(30).optional().allow(''),
    expiresAt: Joi.date().iso().greater('now').optional().allow(null),
  }),
};

export const listUrlsSchema = {
  query: Joi.object().keys({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
  }),
};

/**
 * Create a shortened URL
 */
export const createUrl = async (req, res, next) => {
  try {
    const { longUrl, customSlug, expiresAt } = req.body;
    const userId = req.user ? (req.user.id || req.user._id?.toString()) : null;

    const urlRecord = await shortenerService.createShortUrl({
      longUrl,
      customSlug: customSlug || null,
      expiresAt: expiresAt || null,
      userId,
    });

    const shortUrl = `${config.appUrl}/${urlRecord.shortCode}`;

    return ApiResponse.success(
      res,
      'URL shortened successfully.',
      {
        url: {
          id: urlRecord._id,
          longUrl: urlRecord.longUrl,
          shortCode: urlRecord.shortCode,
          shortUrl,
          expiresAt: urlRecord.expiresAt,
          createdAt: urlRecord.createdAt,
        },
      },
      201
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * Resolve shortcode and redirect to target URL
 */
export const redirectUrl = async (req, res, next) => {
  try {
    const { shortCode } = req.params;

    const resolved = await shortenerService.resolveSlug(shortCode);
    if (!resolved) {
      return res.status(404).send('URL not found or has expired.');
    }

    // Capture requester context details
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Unknown';
    const userAgent = req.headers['user-agent'] || 'Unknown';
    const referrer = req.headers['referer'] || req.headers['referrer'] || 'direct';

    // Queue click tracking event asynchronously
    if (resolved.id) {
      await clickQueue.add({
        urlId: resolved.id,
        ip,
        userAgent,
        referrer,
        timestamp: new Date().toISOString(),
      });
    }

    // Execute critical path redirect immediately
    return res.redirect(302, resolved.longUrl);
  } catch (error) {
    return next(error);
  }
};

/**
 * Get URL details + aggregate statistics
 */
export const getUrlDetails = async (req, res, next) => {
  try {
    const { id } = req.params;

    const urlRecord = await Url.findById(id);
    if (!urlRecord) {
      return ApiResponse.error(res, 'URL not found.', 404);
    }

    // Fetch aggregate total click counts
    const totalClicks = await Click.countDocuments({ urlId: id });

    return ApiResponse.success(res, 'URL details retrieved.', {
      url: {
        id: urlRecord._id,
        longUrl: urlRecord.longUrl,
        shortCode: urlRecord.shortCode,
        shortUrl: `${config.appUrl}/${urlRecord.shortCode}`,
        expiresAt: urlRecord.expiresAt,
        createdAt: urlRecord.createdAt,
      },
      totalClicks,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * List all shortened URLs for authenticated user (paginated)
 */
export const listMyUrls = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const userId = req.user.id || req.user._id.toString();

    const skipIndex = (page - 1) * limit;

    const [urls, total] = await Promise.all([
      Url.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skipIndex)
        .limit(limit),
      Url.countDocuments({ userId }),
    ]);

    const formattedUrls = urls.map((url) => ({
      id: url._id,
      longUrl: url.longUrl,
      shortCode: url.shortCode,
      shortUrl: `${config.appUrl}/${url.shortCode}`,
      expiresAt: url.expiresAt,
      createdAt: url.createdAt,
    }));

    return ApiResponse.success(res, 'URLs retrieved successfully.', {
      urls: formattedUrls,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete short URL and all click events
 */
export const deleteUrl = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user ? (req.user.id || req.user._id?.toString()) : null;

    const urlRecord = await Url.findById(id);
    if (!urlRecord) {
      return ApiResponse.error(res, 'URL not found.', 404);
    }

    // Restrict deletion to owner
    if (userId && urlRecord.userId && urlRecord.userId.toString() !== userId) {
      return ApiResponse.error(res, 'Forbidden: You do not own this URL.', 403);
    }

    // Cascade deletions in database
    await Promise.all([
      Url.findByIdAndDelete(id),
      Click.deleteMany({ urlId: id }),
      cacheService.deleteUrlFromCache(urlRecord.shortCode),
    ]);

    return ApiResponse.success(res, 'URL and all associated analytics data deleted successfully.');
  } catch (error) {
    return next(error);
  }
};

export default {
  createUrl,
  redirectUrl,
  getUrlDetails,
  listMyUrls,
  deleteUrl,
};
