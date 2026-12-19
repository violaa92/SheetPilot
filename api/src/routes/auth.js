const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const repo = require('../data/repo');
const { requireAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

const registerSchema = z.object({
  orgName: z.string().trim().min(2).max(100),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

// Local par sameSite=lax. Alag domains par sameSite=none aur secure=true chahiye.
const sameSite = process.env.COOKIE_SAMESITE || 'lax';
const cookieOptions = {
  httpOnly: true, // JavaScript cookie parh nahi sakta
  sameSite,
  secure: process.env.COOKIE_SECURE === 'true' || sameSite === 'none',
};

function setAuthCookie(res, user) {
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  res.cookie('token', token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

const publicUser = (u) => {
  const { passwordHash, ...rest } = u; // password hash kabhi bahar nahi jata
  return rest;
};

// POST /auth/register: organization + owner user banata hai
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { orgName, name, email, password } = parsed.data;

    const exists = await repo.findUserByEmail(email);
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const org = await repo.createOrg(orgName);
    try {
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await repo.createUser({ orgId: org._id, name, email, passwordHash, role: 'owner' });
      setAuthCookie(res, user);
      return res.status(201).json({ user: publicUser(user) });
    } catch (err) {
      await repo.deleteOrg(org._id).catch(() => {}); // adhura kaam wapas
      if (repo.isUniqueViolation(err)) return res.status(409).json({ error: 'Email already registered' });
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

// POST /auth/login
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }
    const { email, password } = parsed.data;

    const user = await repo.findUserByEmail(email);
    const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

    setAuthCookie(res, user);
    return res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// POST /auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', cookieOptions);
  res.json({ ok: true });
});

// GET /auth/me: abhi kaun login hai
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
