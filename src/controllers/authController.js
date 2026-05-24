import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import ApiResponse from '../utils/apiResponse.js';
import config from '../config/env.js';
import Joi from 'joi';

const SALT_ROUNDS = 10;

// Joi Request Schemas
export const registerSchema = {
  body: Joi.object().keys({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    name: Joi.string().min(2).max(50).required(),
  }),
};

export const loginSchema = {
  body: Joi.object().keys({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),
};

/**
 * Handle new user registration
 */
export const register = async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return ApiResponse.error(res, 'Email is already registered.', 400);
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      name: name.trim(),
    });

    const userResult = {
      id: user._id,
      email: user.email,
      name: user.name,
    };

    return ApiResponse.success(res, 'User registered successfully.', { user: userResult }, 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * Handle user login and JWT dispatch
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return ApiResponse.error(res, 'Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return ApiResponse.error(res, 'Invalid email or password.', 401);
    }

    const token = jwt.sign({ sub: user._id }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    const userResult = {
      id: user._id,
      email: user.email,
      name: user.name,
    };

    return ApiResponse.success(res, 'Logged in successfully.', {
      user: userResult,
      token,
    });
  } catch (error) {
    return next(error);
  }
};

export default {
  register,
  login,
};
