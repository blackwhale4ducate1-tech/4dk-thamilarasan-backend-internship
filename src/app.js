import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import config from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import errorHandler from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import urlRoutes from './routes/url.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import { redirectUrl } from './controllers/urlController.js';

const app = express();

// Security headers
app.use(helmet());

// Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CORS Whitelist setup
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || config.corsOrigin.indexOf(origin) !== -1 || config.env === 'development' || config.env === 'test') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// General API rate limiter
app.use('/api', apiRateLimiter);

// API Namespaces
app.use('/api/auth', authRoutes);
app.use('/api/urls', urlRoutes);
app.use('/api/analytics', analyticsRoutes);

// Root path redirect handler for shortCodes (e.g. GET /aBc123D)
app.get('/:shortCode', redirectUrl);

// Root welcome message
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the URL Shortener & Analytics API',
    status: 'healthy',
  });
});

// 404 Route Not Found handler
app.use((req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// Centralized error middleware
app.use(errorHandler);

export default app;
