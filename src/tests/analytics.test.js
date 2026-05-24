import { jest } from '@jest/globals';

// Mock DB, Redis, Bull queue and Mongoose models
jest.unstable_mockModule('../config/db.js', () => ({
  default: jest.fn(),
  connectDb: jest.fn(),
}));

jest.unstable_mockModule('../config/redis.js', () => ({
  default: {
    connect: jest.fn(),
    on: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    isReady: true,
  },
  connectRedis: jest.fn(),
}));

const mockQueue = {
  add: jest.fn(),
  process: jest.fn(),
  on: jest.fn(),
};
jest.unstable_mockModule('../config/bull.js', () => ({
  default: mockQueue,
  clickQueue: mockQueue,
}));

const mockUrlModel = {
  create: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
};
jest.unstable_mockModule('../models/Url.model.js', () => ({
  default: mockUrlModel,
}));

const mockUserModel = {
  create: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
};
jest.unstable_mockModule('../models/User.model.js', () => ({
  default: mockUserModel,
}));

const mockClickModel = {
  create: jest.fn(),
  deleteMany: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
};
jest.unstable_mockModule('../models/Click.model.js', () => ({
  default: mockClickModel,
}));

// Load app dynamically
const appModule = await import('../app.js');
const app = appModule.default;
const supertestModule = await import('supertest');
const request = supertestModule.default;
const jwtModule = await import('jsonwebtoken');
const jwt = jwtModule.default;
const configModule = await import('../config/env.js');
const config = configModule.default;

describe('URL Analytics Endpoint API Tests', () => {
  let token;
  const mockUserId = '664f3312a02b331000000001';
  const mockUrlId = '664f3312a02b331000000005';

  beforeEach(() => {
    jest.clearAllMocks();
    token = jwt.sign({ sub: mockUserId }, config.jwt.secret, { expiresIn: '1h' });
  });

  describe('GET /api/analytics/:id', () => {
    it('should retrieve aggregated analytics details for the owner', async () => {
      // Mock user find for auth middleware
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: mockUserId, email: 'user@test.com' }),
      });

      // Mock Url find
      mockUrlModel.findById.mockResolvedValue({
        _id: mockUrlId,
        longUrl: 'https://google.com',
        shortCode: 'abc1234',
        userId: mockUserId,
      });

      // Mock click aggregations
      mockClickModel.aggregate
        .mockResolvedValueOnce([{ totalClicks: 10, uniqueVisitors: 8 }]) // totals
        .mockResolvedValueOnce([{ date: '2026-05-23', clicks: 10 }])   // daily clicks
        .mockResolvedValueOnce([{ country: 'US', clicks: 8 }])         // countries
        .mockResolvedValueOnce([{ browser: 'Chrome', clicks: 6 }])     // browsers
        .mockResolvedValueOnce([{ os: 'Windows', clicks: 5 }])         // os
        .mockResolvedValueOnce([{ deviceType: 'desktop', clicks: 7 }]) // devices
        .mockResolvedValueOnce([{ referrer: 'direct', clicks: 10 }]);   // referrers

      const response = await request(app)
        .get(`/api/analytics/${mockUrlId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.totalClicks).toBe(10);
      expect(response.body.data.uniqueVisitors).toBe(8);
      expect(response.body.data.browsers[0].browser).toBe('Chrome');
      expect(response.body.data.topCountries[0].country).toBe('US');
      expect(mockClickModel.aggregate).toHaveBeenCalledTimes(7);
    });

    it('should forbid user from accessing analytics if they do not own the URL', async () => {
      // Mock user find for auth middleware
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: mockUserId, email: 'user@test.com' }),
      });

      // Mock Url owned by someone else
      mockUrlModel.findById.mockResolvedValue({
        _id: mockUrlId,
        longUrl: 'https://google.com',
        shortCode: 'abc1234',
        userId: 'different-user-id',
      });

      const response = await request(app)
        .get(`/api/analytics/${mockUrlId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Forbidden');
    });
  });
});
