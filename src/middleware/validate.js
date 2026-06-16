const { error } = require('../utils/response');

/**
 * Express middleware to validate request bodies against a Joi schema.
 * @param {import('joi').Schema} schema - The Joi validation schema
 */
const validate = (schema) => (req, res, next) => {
  const { error: validationError } = schema.validate(req.body, {
    abortEarly: false,
    allowUnknown: true
  });

  if (validationError) {
    const details = validationError.details.map(d => ({
      message: d.message,
      path: d.path.join('.')
    }));
    return res.status(400).json(error('VALIDATION_ERROR', 'Validation failed', details));
  }

  next();
};

module.exports = validate;
