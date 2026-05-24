import { Router } from 'express';
import authController, { registerSchema, loginSchema } from '../controllers/authController.js';
import validate from '../middleware/validate.js';

const router = Router();

// Registration
router.post('/register', validate(registerSchema), authController.register);

// Login
router.post('/login', validate(loginSchema), authController.login);

export default router;
