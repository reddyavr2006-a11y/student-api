import express from 'express';
import { body, query, validationResult } from 'express-validator';
import mongoose from 'mongoose';
import authMiddleware from '../middleware/authMiddleware.js';
import Student from '../models/Student.js';

const router = express.Router();

const studentRules = [
  body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('name is required'),
  body('rollNumber').isString().trim().isLength({ min: 1, max: 50 }).withMessage('rollNumber is required'),
  body('email').isString().trim().isEmail().normalizeEmail().withMessage('valid email required'),
  body('marks').optional().isArray().withMessage('marks must be an array'),
  body('marks.*.subject').optional().isString().trim().notEmpty().withMessage('mark subject is required'),
  body('marks.*.score').optional().isFloat({ min: 0, max: 100 }).toFloat().withMessage('mark score must be between 0 and 100'),
  body('enrolledAt').optional().isISO8601().toDate().withMessage('enrolledAt must be a valid date'),
  body('isActive').optional().isBoolean().toBoolean().withMessage('isActive must be a boolean'),
];

const patchRules = [
  body('name').optional().isString().trim().isLength({ min: 1, max: 100 }),
  body('rollNumber').optional().isString().trim().isLength({ min: 1, max: 50 }),
  body('email').optional().isString().trim().isEmail().normalizeEmail(),
  body('marks').optional().isArray().withMessage('marks must be an array'),
  body('marks.*.subject').optional().isString().trim().notEmpty().withMessage('mark subject is required'),
  body('marks.*.score').optional().isFloat({ min: 0, max: 100 }).toFloat().withMessage('mark score must be between 0 and 100'),
  body('enrolledAt').optional().isISO8601().toDate(),
  body('isActive').optional().isBoolean().toBoolean(),
];

const allowedFields = new Set(['name', 'rollNumber', 'email', 'marks', 'enrolledAt', 'isActive']);
const allowedSortFields = ['name', 'rollNumber', 'email', 'enrolledAt', 'isActive', 'marks'];
const listQueryRules = [
  query('page').optional().isInt({ min: 1 }).toInt().withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt().withMessage('limit must be between 1 and 100'),
  query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('search must be at most 100 characters'),
  query('sort').optional().isIn(allowedSortFields).withMessage('sort is not a supported field'),
  query('order').optional().isIn(['asc', 'desc']).withMessage('order must be asc or desc'),
];

function pickAllowedFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  return Object.fromEntries(Object.entries(body).filter(([key]) => allowedFields.has(key)));
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function invalidObjectId(res, id) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ success: false, message: 'Invalid ID' });
    return true;
  }
  return false;
}

function handleStudentError(err, res, next) {
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A student with that roll number or email already exists',
    });
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid student data' });
  }
  return next(err);
}

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }
  next();
};

// GET /api/students?page=1&limit=10&search=ra&sort=name
router.get('/', listQueryRules, handleValidation, async (req, res, next) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.search) {
      const searchTerm = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: searchTerm, $options: 'i' } },
        { email: { $regex: searchTerm, $options: 'i' } },
        { rollNumber: { $regex: searchTerm, $options: 'i' } },
      ];
    }

    const sort = {};
    if (req.query.sort) {
      const sortField = req.query.sort === 'marks' ? 'marks.score' : req.query.sort;
      sort[sortField] = req.query.order === 'desc' ? -1 : 1;
    } else {
      sort.enrolledAt = -1;
    }

    const [data, total] = await Promise.all([
      Student.find(filter).sort(sort).skip(skip).limit(limit),
      Student.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/students/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (invalidObjectId(res, req.params.id)) return;
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.status(200).json({ success: true, data: student });
  } catch (err) {
    next(err);
  }
});

// POST /api/students
router.post('/', authMiddleware, studentRules, handleValidation, async (req, res, next) => {
  try {
    const student = await Student.create(pickAllowedFields(req.body));
    res.status(201).json({ success: true, id: student._id, data: student });
  } catch (err) {
    handleStudentError(err, res, next);
  }
});

// PUT /api/students/:id
router.put('/:id', authMiddleware, studentRules, handleValidation, async (req, res, next) => {
  try {
    if (invalidObjectId(res, req.params.id)) return;
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const replacement = pickAllowedFields(req.body);
    if (!Object.prototype.hasOwnProperty.call(replacement, 'marks')) replacement.marks = [];
    if (!Object.prototype.hasOwnProperty.call(replacement, 'enrolledAt')) replacement.enrolledAt = new Date();
    if (!Object.prototype.hasOwnProperty.call(replacement, 'isActive')) replacement.isActive = true;
    student.set(replacement);
    await student.save();

    res.status(200).json({ success: true, data: student });
  } catch (err) {
    handleStudentError(err, res, next);
  }
});

// PATCH /api/students/:id
router.patch('/:id', authMiddleware, patchRules, handleValidation, async (req, res, next) => {
  try {
    if (invalidObjectId(res, req.params.id)) return;
    const updates = pickAllowedFields(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'At least one editable field is required' });
    }
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.status(200).json({ success: true, data: student });
  } catch (err) {
    handleStudentError(err, res, next);
  }
});

// DELETE /api/students/:id
router.delete('/:id', authMiddleware, async (req, res, next) => {
  try {
    if (invalidObjectId(res, req.params.id)) return;
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.status(200).json({ success: true, data: { id: student._id } });
  } catch (err) {
    next(err);
  }
});

export default router;