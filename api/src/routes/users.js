const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const repo = require('../data/repo');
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
    res.json({ users: await repo.listUsers(req.user.orgId) });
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

    if (await repo.findUserByEmail(email)) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const user = await repo.createUser({ orgId: req.user.orgId, name, email, passwordHash, role });
      const { passwordHash: _hidden, ...safe } = user;
      res.status(201).json({ user: safe });
    } catch (err) {
      if (repo.isUniqueViolation(err)) return res.status(409).json({ error: 'Email already registered' });
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// PATCH /users/:id: owner role ya active badalta hai
router.patch('/:id', requireRole('owner'), async (req, res, next) => {
  try {
    const { id } = req.params;

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }

    if (id === req.user._id) {
      return res.status(400).json({ error: 'You cannot change your own role or status' });
    }

    // Dusri org ka user bhi "404" dega (ye batata hi nahi ke wo maujood hai)
    const target = await repo.findUserInOrg(id, req.user.orgId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (target.role === 'owner') {
      return res.status(403).json({ error: 'Cannot modify an owner' });
    }

    const user = await repo.updateUser(id, req.user.orgId, parsed.data);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
