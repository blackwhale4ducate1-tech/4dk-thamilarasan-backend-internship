import mongoose from 'mongoose';
import Click from '../models/Click.model.js';
import Url from '../models/Url.model.js';

/**
 * Fetch and aggregate detailed analytics for a URL
 * @param {string} urlId Mongoose ObjectId of the URL
 * @returns {Promise<object|null>} Aggregated analytics data or null if URL not found
 */
export const getUrlAnalytics = async (urlId) => {
  const objectId = new mongoose.Types.ObjectId(urlId);

  // Confirm target URL exists
  const url = await Url.findById(objectId);
  if (!url) {
    return null;
  }

  // Execute analytics aggregation queries in parallel
  const [
    totals,
    clicksOverTime,
    topCountries,
    browsers,
    osBreakdown,
    deviceTypes,
    referrers,
  ] = await Promise.all([
    // 1. Total clicks & unique IPs
    Click.aggregate([
      { $match: { urlId: objectId } },
      {
        $group: {
          _id: null,
          totalClicks: { $sum: 1 },
          ips: { $addToSet: '$ip' },
        },
      },
      {
        $project: {
          _id: 0,
          totalClicks: 1,
          uniqueVisitors: { $size: '$ips' },
        },
      },
    ]),

    // 2. Timeline clicks (grouped daily)
    Click.aggregate([
      { $match: { urlId: objectId } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          clicks: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { date: '$_id', clicks: 1, _id: 0 } },
    ]),

    // 3. Top Countries
    Click.aggregate([
      { $match: { urlId: objectId } },
      { $group: { _id: '$country', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $limit: 10 },
      { $project: { country: '$_id', clicks: 1, _id: 0 } },
    ]),

    // 4. Browser Breakdown
    Click.aggregate([
      { $match: { urlId: objectId } },
      { $group: { _id: '$browser', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $project: { browser: '$_id', clicks: 1, _id: 0 } },
    ]),

    // 5. OS Breakdown
    Click.aggregate([
      { $match: { urlId: objectId } },
      { $group: { _id: '$os', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $project: { os: '$_id', clicks: 1, _id: 0 } },
    ]),

    // 6. Device Breakdown
    Click.aggregate([
      { $match: { urlId: objectId } },
      { $group: { _id: '$deviceType', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $project: { deviceType: '$_id', clicks: 1, _id: 0 } },
    ]),

    // 7. Referrers Breakdown
    Click.aggregate([
      { $match: { urlId: objectId } },
      { $group: { _id: '$referrer', clicks: { $sum: 1 } } },
      { $sort: { clicks: -1 } },
      { $project: { referrer: '$_id', clicks: 1, _id: 0 } },
    ]),
  ]);

  const summaryTotals = totals[0] || { totalClicks: 0, uniqueVisitors: 0 };

  return {
    url: {
      id: url._id,
      longUrl: url.longUrl,
      shortCode: url.shortCode,
      createdAt: url.createdAt,
      expiresAt: url.expiresAt,
    },
    totalClicks: summaryTotals.totalClicks,
    uniqueVisitors: summaryTotals.uniqueVisitors,
    clicksOverTime,
    topCountries,
    browsers,
    os: osBreakdown,
    devices: deviceTypes,
    referrers,
  };
};

export default {
  getUrlAnalytics,
};
