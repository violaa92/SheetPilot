const jwt = require('jsonwebtoken');
const repo = require('../data/repo');

// Login check: cookie se token parhta hai aur req.user set karta hai.
// orgId hamesha database ke user se aata hai, request body se kabhi nahi.
async function requireAuth(req, res, next) {
  let payload;
  try {
    const token = req.cookies && req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Not authenticated' });
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  try {
    const user = await repo.findUserById(String(payload.userId));
    if (!user || !user.active) return res.status(401).json({ error: 'Not authenticated' });
    req.user = user;
    next();
  } catch (err) {
    next(err); // database ka masla: 500, 401 nahi
  }
}

// Role check: requireRole('owner', 'manager')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
