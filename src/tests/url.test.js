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
  findByIdAndDelete: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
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

// Load app and modules dynamically
const appModule = await import('../app.js');
const app = appModule.default;
const supertestModule = await import('supertest');
const request = supertestModule.default;
const jwtModule = await import('jsonwebtoken');
const jwt = jwtModule.default;
const configModule = await import('../config/env.js');
const config = configModule.default;

describe('URL Shortener Endpoints API Tests', () => {
  let token;
  const mockUserId = '664f3312a02b331000000001';

  beforeEach(() => {
    jest.clearAllMocks();
    token = jwt.sign({ sub: mockUserId }, config.jwt.secret, { expiresIn: '1h' });
  });

  describe('POST /api/urls', () => {
    it('should shorten a URL successfully and return 201', async () => {
      // Mock Url.findOne to return null (slug is unique)
      mockUrlModel.findOne.mockResolvedValueOnce(null);
      // Mock Url.create
      mockUrlModel.create.mockResolvedValueOnce({
        _id: '664f3312a02b331000000005',
        longUrl: 'https://google.com',
        shortCode: 'abc1234',
        userId: null,
        createdAt: new Date(),
      });

      const response = await request(app)
        .post('/api/urls')
        .send({
          longUrl: 'https://google.com',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.url.shortCode).toBe('abc1234');
      expect(response.body.data.url.shortUrl).toContain('abc1234');
    });

    it('should accept custom slug and register it if unique', async () => {
      mockUrlModel.findOne.mockResolvedValueOnce(null);
      mockUrlModel.create.mockResolvedValueOnce({
        _id: '664f3312a02b331000000006',
        longUrl: 'https://google.com',
        shortCode: 'my-custom-link',
        userId: mockUserId,
        createdAt: new Date(),
      });

      // Mock user find for auth middleware
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: mockUserId, email: 'user@test.com' }),
      });

      const response = await request(app)
        .post('/api/urls')
        .set('Authorization', `Bearer ${token}`)
        .send({
          longUrl: 'https://google.com',
          customSlug: 'my-custom-link',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.url.shortCode).toBe('my-custom-link');
    });
  });

  describe('GET /:shortCode', () => {
    it('should redirect 302 to long URL and add tracking job to queue', async () => {
      const redisModule = await import('../config/redis.js');
      const redisClient = redisModule.default;
      
      // Mock Redis cache miss
      redisClient.get.mockResolvedValueOnce(null);

      // Mock DB lookup
      mockUrlModel.findOne.mockResolvedValueOnce({
        _id: '664f3312a02b331000000005',
        longUrl: 'https://google.com',
        shortCode: 'abc1234',
        expiresAt: null,
      });

      // Mock Redis cache set
      redisClient.set.mockResolvedValueOnce('OK');

      const response = await request(app)
        .get('/abc1234');

      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('https://google.com');
      expect(mockQueue.add).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /api/urls/:id', () => {
    it('should delete URL and its click data successfully', async () => {
      // Mock user find for auth middleware
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: mockUserId, email: 'user@test.com' }),
      });

      // Mock findById for URL verification
      mockUrlModel.findById.mockResolvedValueOnce({
        _id: '664f3312a02b331000000005',
        shortCode: 'abc1234',
        userId: mockUserId,
      });

      // Mock deletes
      mockUrlModel.findByIdAndDelete.mockResolvedValueOnce(true);
      mockClickModel.deleteMany.mockResolvedValueOnce({ deletedCount: 5 });

      const response = await request(app)
        .delete('/api/urls/664f3312a02b331000000005')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted successfully');
    });
  });
});
