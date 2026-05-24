import app from './app.js';
import config from './config/env.js';
import { connectDb } from './config/db.js';
import { connectRedis } from './config/redis.js';
import logger from './utils/logger.js';

// Boot background Bull Worker processor automatically by importing it
import './jobs/clickProcessor.js';

const startServer = async () => {
  try {
    logger.info('Starting URL Shortener & Analytics API Server...');

    // Connect databases
    await connectDb();
    await connectRedis();

    // Start Express listener
    const server = app.listen(config.port, () => {
      logger.info(`================================================`);
      logger.info(` URL Shortener Server running on port: ${config.port}`);
      logger.info(` Mode: ${config.env}`);
      logger.info(` URL:  ${config.appUrl}`);
      logger.info(`================================================`);
    });

    // Graceful shutdown helper
    const shutdown = (signal) => {
      logger.info(`Received ${signal}. Graceful shutdown initiated.`);
      server.close(() => {
        logger.info('HTTP server closed. Exiting process.');
        process.exit(0);
      });

      setTimeout(() => {
        logger.error('Forceful shutdown executed after timeout.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('Fatal error during server startup:', error);
    process.exit(1);
  }
};

startServer();
