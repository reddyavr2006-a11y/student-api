import express from 'express';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import mongoose from 'mongoose';
import User from '../models/User.js';

const router = express.Router();

router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts' },
}));

const passwordRules = [
  body('password').isString().isLength({ min: 8, max: 128 }).withMessage('password must be 8-128 characters'),
];

const registrationRules = [
  body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('name must be 1-100 characters'),
  body('email').isString().trim().isEmail().normalizeEmail().withMessage('valid email required'),
  ...passwordRules,
];

const loginRules = [
  body('email').isString().trim().isEmail().normalizeEmail().withMessage('valid email required'),
  ...passwordRules,
];

const refreshTokenRules = [
  body('refreshToken').isString().notEmpty().withMessage('refreshToken is required'),
];

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
  }
  next();
};

function hashRefreshToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function refreshTokenMatches(storedHash, token) {
  if (typeof storedHash !== 'string') return false;
  const stored = Buffer.from(storedHash, 'hex');
  const presented = Buffer.from(hashRefreshToken(token), 'hex');
  return stored.length === presented.length && timingSafeEqual(stored, presented);
}

function createAccessToken(user) {
  return jwt.sign(
    { id: String(user._id), email: user.email, type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function createRefreshToken(user) {
  return jwt.sign(
    { id: String(user._id), type: 'refresh', jti: randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '30d' }
  );
}

// POST /api/auth/register
router.post('/register', registrationRules, handleValidation, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hash });
    res.status(201).json({
      success: true,
      data: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', loginRules, handleValidation, async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      return res.status(500).json({ success: false, message: 'Server configuration error' });
    }

    const user = await User.findOne({ email: req.body.email }).select('+password +refreshTokenHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(req.body.password, user.password);
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    user.refreshTokenHash = hashRefreshToken(refreshToken);
    await user.save();

    res.status(200).json({ success: true, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', refreshTokenRules, handleValidation, async (req, res, next) => {
  if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    return res.status(500).json({ success: false, message: 'Server configuration error' });
  }

  let payload;
  try {
    payload = jwt.verify(req.body.refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }
  if (
    !payload
    || typeof payload !== 'object'
    || payload.type !== 'refresh'
    || !mongoose.isValidObjectId(payload.id)
  ) {
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }

  try {
    const user = await User.findById(payload.id).select('+refreshTokenHash');
    if (!user || !refreshTokenMatches(user.refreshTokenHash, req.body.refreshToken)) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken(user);
    const rotatedUser = await User.findOneAndUpdate(
      { _id: user._id, refreshTokenHash: user.refreshTokenHash },
      { $set: { refreshTokenHash: hashRefreshToken(refreshToken) } },
      { new: true, runValidators: true }
    );
    if (!rotatedUser) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    res.status(200).json({ success: true, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
});

export default router;