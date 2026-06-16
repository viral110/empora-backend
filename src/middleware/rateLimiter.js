const rateLimit = require('express-rate-limit');
const { error } = require('../utils/response');

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    res.status(429).json(error('RATE_LIMIT_EXCEEDED', 'Too many requests, please try again later.'));
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    res.status(429).json(error('AUTH_RATE_LIMIT_EXCEEDED', 'Too many authentication attempts, please try again after 15 minutes.'));
  }
});

module.exports = {
  generalLimiter,
  authLimiter
};
