const { error } = require('../utils/response');

/**
 * Global Express Error Handler Middleware
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details;

  // Log the error details internally for debugging
  console.error('[Error Handler Log]:', err);

  // 1. Joi / Input Validation Errors
  if (err.isJoi || err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = err.message || 'Validation failed';
    details = err.details || [];
  }
  // 2. JWT Verification & Authentication Errors
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'UNAUTHORIZED';
    message = 'Invalid token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Token has expired';
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 401;
    code = 'UNAUTHORIZED';
    message = err.message || 'Unauthorized';
  }
  // 3. Database Constraint / DB Errors (MySQL & PostgreSQL compatible check)
  else if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062 || err.code === '23505') {
    statusCode = 409;
    code = 'CONFLICT';
    message = 'Resource already exists (duplicate entry)';
    if (err.sqlMessage) {
      details = { sqlMessage: err.sqlMessage };
    }
  } else if (err.code === 'ER_NO_REFERENCED_ROW' || err.code === 'ER_NO_REFERENCED_ROW_2' || err.errno === 1452 || err.code === '23503') {
    statusCode = 400;
    code = 'FOREIGN_KEY_VIOLATION';
    message = 'Referenced resource does not exist';
    if (err.sqlMessage) {
      details = { sqlMessage: err.sqlMessage };
    }
  } else if (err.code === 'ER_ROW_IS_REFERENCED' || err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
    statusCode = 409;
    code = 'FOREIGN_KEY_VIOLATION';
    message = 'Cannot modify or delete because this resource is referenced by other items';
    if (err.sqlMessage) {
      details = { sqlMessage: err.sqlMessage };
    }
  }
  // 4. Custom status errors or errors thrown elsewhere in the app
  else {
    if (err.status && typeof err.status === 'number') {
      statusCode = err.status;
    } else if (err.statusCode && typeof err.statusCode === 'number') {
      statusCode = err.statusCode;
    }

    if (err.code) {
      code = err.code.toString();
    } else {
      // Map common HTTP status codes to logical string codes
      switch (statusCode) {
        case 400: code = 'BAD_REQUEST'; break;
        case 401: code = 'UNAUTHORIZED'; break;
        case 403: code = 'FORBIDDEN'; break;
        case 404: code = 'NOT_FOUND'; break;
        case 409: code = 'CONFLICT'; break;
        case 422: code = 'UNPROCESSABLE_ENTITY'; break;
      }
    }

    if (err.message) {
      message = err.message;
    }

    if (err.details) {
      details = err.details;
    }
  }

  res.status(statusCode).json(error(code, message, details));
};

module.exports = errorHandler;
