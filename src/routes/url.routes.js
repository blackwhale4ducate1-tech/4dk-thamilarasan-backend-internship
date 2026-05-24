import { Router } from 'express';
import urlController, { createUrlSchema, listUrlsSchema } from '../controllers/urlController.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { urlCreationLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Create short URL (optional authentication, rate-limited to prevent spam)
router.post('/', optionalAuth, urlCreationLimiter, validate(createUrlSchema), urlController.createUrl);

// List authenticated user's shortened links
router.get('/', auth, validate(listUrlsSchema), urlController.listMyUrls);

// Retrieve URL metadata & aggregate statistics
router.get('/:id', optionalAuth, urlController.getUrlDetails);

// Delete shortened link (authenticated owner only)
router.delete('/:id', auth, urlController.deleteUrl);

export default router;
