import { nanoid } from 'nanoid';
import Url from '../models/Url.model.js';
import cacheService from './cache.service.js';

/**
 * Generate a unique alphanumeric slug
 * @param {number} [length=7] Length of the slug
 * @returns {Promise<string>} Unique slug code
 */
export const generateUniqueSlug = async (length = 7) => {
  let isUnique = false;
  let slug = '';

  // Retry loop in the rare event of a nanoid collision
  while (!isUnique) {
    slug = nanoid(length);
    const existing = await Url.findOne({ shortCode: slug });
    if (!existing) {
      isUnique = true;
    }
  }
  return slug;
};

/**
 * Shorten a long URL, saving it in database
 * @param {object} params Shorten parameters
 * @param {string} params.longUrl Target URL
 * @param {string} [params.customSlug] Optional user-defined alias
 * @param {Date|string} [params.expiresAt] Optional expiration timestamp
 * @param {string} [params.userId] Optional authenticated creator ID
 * @returns {Promise<object>} Created URL database document
 */
export const createShortUrl = async ({ longUrl, customSlug, expiresAt, userId = null }) => {
  let slug = '';

  if (customSlug) {
    const trimmedSlug = customSlug.trim();
    // Validate character sets (alphanumeric, dashes, underscores)
    const slugRegex = /^[a-zA-Z0-9-_]+$/;
    if (!slugRegex.test(trimmedSlug)) {
      const error = new Error('Custom slug must contain only alphanumeric characters, dashes, or underscores');
      error.statusCode = 400;
      throw error;
    }

    // Verify uniqueness
    const existing = await Url.findOne({ shortCode: trimmedSlug });
    if (existing) {
      const error = new Error('Custom slug is already in use');
      error.statusCode = 400;
      throw error;
    }
    slug = trimmedSlug;
  } else {
    slug = await generateUniqueSlug(7);
  }

  const urlDocument = await Url.create({
    longUrl,
    shortCode: slug,
    userId,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  });

  return urlDocument;
};

/**
 * Resolve a short slug to its long URL destination, checking cache first
 * @param {string} shortCode Slug
 * @returns {Promise<object|null>} { id, longUrl } or null if invalid/expired
 */
export const resolveSlug = async (shortCode) => {
  // Check cache first
  const cachedValue = await cacheService.getUrlFromCache(shortCode);
  if (cachedValue) {
    try {
      return JSON.parse(cachedValue);
    } catch (error) {
      // Fallback in case of raw string cache legacy
      return { id: null, longUrl: cachedValue };
    }
  }

  // Fallback to database
  const urlRecord = await Url.findOne({ shortCode });
  if (!urlRecord) {
    return null;
  }

  // Check if expired
  if (urlRecord.expiresAt && urlRecord.expiresAt < new Date()) {
    return null;
  }

  const result = { id: urlRecord._id, longUrl: urlRecord.longUrl };

  // Update Cache (stores JSON string representing metadata)
  await cacheService.setUrlInCache(shortCode, JSON.stringify(result));

  return result;
};

export default {
  generateUniqueSlug,
  createShortUrl,
  resolveSlug,
};
