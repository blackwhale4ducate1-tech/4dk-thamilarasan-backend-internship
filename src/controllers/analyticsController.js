import analyticsService from '../services/analytics.service.js';
import Url from '../models/Url.model.js';
import ApiResponse from '../utils/apiResponse.js';

/**
 * Get detailed analytics breakdown for a specific shortened URL
 */
export const getAnalytics = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user ? (req.user.id || req.user._id?.toString()) : null;

    // Retrieve URL record to verify ownership
    const urlRecord = await Url.findById(id);
    if (!urlRecord) {
      return ApiResponse.error(res, 'URL not found.', 404);
    }

    // Ownership check (restricted to creators if created while logged in)
    if (urlRecord.userId && (!userId || urlRecord.userId.toString() !== userId)) {
      return ApiResponse.error(res, 'Forbidden: You do not have permission to view analytics for this URL.', 403);
    }

    // Execute aggregation query engine
    const analytics = await analyticsService.getUrlAnalytics(id);

    return ApiResponse.success(res, 'Analytics retrieved successfully.', analytics);
  } catch (error) {
    return next(error);
  }
};

export default {
  getAnalytics,
};
