const { error } = require('../utils/response');

/**
 * RBAC authorization guard.
 * @param {...string} roles - Array of authorized roles
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json(error('FORBIDDEN', 'Insufficient permissions'));
  }
  next();
};

module.exports = requireRole;
