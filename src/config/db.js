import mongoose from 'mongoose';
import config from './env.js';
import logger from '../utils/logger.js';

/**
 * Connect to MongoDB database
 */
export const connectDb = async () => {
  try {
    const conn = await mongoose.connect(config.mongodb.uri);
    logger.info(`MongoDB connected successfully: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    logger.error('MongoDB connection failed:', error);
    if (config.env !== 'test') {
      process.exit(1);
    }
  }
};

export default connectDb;
