const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');

const Organization = require('../models/Organization');
const User = require('../models/User');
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

// Local par sameSite=lax. Live par (alag domains: Vercel + Render) sameSite=none aur secure=true chahiye.
const sameSite = process.env.COOKIE_SAMESITE || 'lax';
const cookieOptions = {
  httpOnly: true, // JavaScript cookie parh nahi sakta
  sameSite,
  secure: process.env.COOKIE_SECURE === 'true' || sameSite === 'none',
};

function setAuthCookie(res, user) {
  const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
  res.cookie('token', token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

// POST /auth/register: organization + owner user banata hai
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message });
    }
    const { orgName, name, email, password } = parsed.data;

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const org = await Organization.create({ name: orgName });
    try {
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        orgId: org._id,
        name,
        email,
        passwordHash,
        role: 'owner',
      });
      setAuthCookie(res, user);
      return res.status(201).json({ user });
    } catch (err) {
      await Organization.findByIdAndDelete(org._id); // adhura kaam wapas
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

    const user = await User.findOne({ email: email.toLowerCase() });
    const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Invalid email or password' });

    setAuthCookie(res, user);
    return res.json({ user });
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
