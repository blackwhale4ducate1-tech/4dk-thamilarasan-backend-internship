import jwt from 'jsonwebtoken';
import config from '../config/env.js';
import User from '../models/User.model.js';
import ApiResponse from '../utils/apiResponse.js';

/**
 * Authentication middleware that verifies JWT bearer token
 */
export const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.error(res, 'Unauthorized: Missing or invalid token format. Use Bearer <token>', 401);
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return ApiResponse.error(res, 'Unauthorized: Access token has expired', 401);
      }
      return ApiResponse.error(res, 'Unauthorized: Invalid access token', 401);
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      return ApiResponse.error(res, 'Unauthorized: User not found', 401);
    }

    // Attach active user to request
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

/**
 * Optional authentication middleware: parses user details if token is sent, otherwise lets request pass through
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // proceed as anonymous
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      return ApiResponse.error(res, 'Unauthorized: Invalid token format', 401);
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (user) {
      req.user = user;
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

export default {
  auth,
  optionalAuth,
};
