import Queue from 'bull';
import config from './env.js';
import logger from '../utils/logger.js';

// Redis connection options for Bull (which uses ioredis under the hood)
export const bullRedisOpts = {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password || undefined,
  },
};

// Queue instance to push click analytics events
export const clickQueue = new Queue('clicks', bullRedisOpts);

clickQueue.on('error', (error) => {
  logger.error('Bull ClickQueue error:', error);
});

clickQueue.on('completed', (job) => {
  logger.debug(`Bull Job ${job.id} completed successfully`);
});

export default clickQueue;
