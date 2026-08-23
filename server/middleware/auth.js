const jwt = require('jsonwebtoken');
const Technician = require('../models/Technician');
const verifyToken = token => jwt.verify(token, process.env.JWT_SECRET || 'development-secret-change-me');
async function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    req.user = verifyToken(token);
    const tech = await Technician.findById(req.user.id).select('active');
    if (!tech || tech.active === false) return res.status(401).json({ message: 'Account deactivated' });
    next();
  } catch { res.status(401).json({ message: 'Invalid or expired token' }); }
}
function admin(req, res, next) { if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access required' }); next(); }
module.exports = { auth, admin, verifyToken };
