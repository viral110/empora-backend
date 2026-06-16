const jwt = require('jsonwebtoken');
const { error } = require('../utils/response');

const JWT_SECRET = process.env.JWT_SECRET || 'your-very-long-secret-key';

/**
 * JWT Authentication Middleware
 */
const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json(error('UNAUTHORIZED', 'No token provided'));
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
      companyId: decoded.companyId
    };
    next();
  } catch (err) {
    // Standardize mapping for JWT token errors
    const errCode = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED';
    const errMsg = err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid or expired token';
    return res.status(401).json(error(errCode, errMsg));
  }
};

module.exports = authenticateJWT;
