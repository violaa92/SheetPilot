const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { z } = require('zod');

const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Is file ke saare routes ke liye login zaroori hai
router.use(requireAuth);

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(100), // temporary password
  role: z.enum(['manager', 'staff']).default('staff'),
});

const patchSchema = z
  .object({
    role: z.enum(['manager', 'staff']).optional(),
    active: z.boolean().optional(),
  })
  .refine((d) => d.role !== undefined || d.active !== undefined, {
    message: 'Nothing to update',
  });

// GET /users: sirf apni organization ke users (orgId hamesha req.user se)
router.get('/', requireRole('owner', 'manager'), async (req, res, next) => {
  try {
    const users = await User.find({ orgId: req.user.orgId }).sort({ createdAt: 1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// POST /users: owner naya user bulata hai (temporary password ke saath)
router.post('/', requireRole('owner'), async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { name, email, password, role } = parsed.data;

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      orgId: req.user.orgId, // body se nahi, login user se
      name,
      email,
      passwordHash,
      role,
    });
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

// PATCH /users/:id: owner role ya active badalta hai
router.patch('/:id', requireRole('owner'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: 'User not found' });
    }

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({ error: 'You cannot change your own role or status' });
    }

    // Dusri org ka user bhi "404" dega (ye batata hi nahi ke wo maujood hai)
    const target = await User.findOne({ _id: id, orgId: req.user.orgId });
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.role === 'owner') {
      return res.status(403).json({ error: 'Cannot modify an owner' });
    }

    if (parsed.data.role !== undefined) target.role = parsed.data.role;
    if (parsed.data.active !== undefined) target.active = parsed.data.active;
    await target.save();

    res.json({ user: target });
  } catch (err) {
    next(err);
  }
});

module.exports = router;