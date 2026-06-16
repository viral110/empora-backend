const Joi = require('joi');

const passwordPattern = Joi.string().min(8).required().messages({
  'string.min': 'Password must be at least 8 characters long',
  'any.required': 'Password is required'
});

const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  }),
  password: Joi.string().required().messages({
    'any.required': 'Password is required'
  })
});

const registerCompanySchema = Joi.object({
  companyName: Joi.string().trim().required().messages({
    'any.required': 'Company Name is required'
  }),
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid company email address',
    'any.required': 'Company Email is required'
  }),
  industryType: Joi.string().trim().required().messages({
    'any.required': 'Industry type is required'
  }),
  gstNumber: Joi.string().trim().required().messages({
    'any.required': 'GST Number is required'
  }),
  cinNumber: Joi.string().trim().required().messages({
    'any.required': 'CIN Number is required'
  }),
  panNumber: Joi.string().trim().required().messages({
    'any.required': 'PAN Number is required'
  }),
  companyAddress: Joi.string().trim().required().messages({
    'any.required': 'Company address is required'
  }),
  contactNumber: Joi.string().trim().required().messages({
    'any.required': 'Contact number is required'
  })
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required().messages({
    'any.required': 'Refresh token is required'
  })
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  })
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().required().messages({
    'any.required': 'Reset token is required'
  }),
  newPassword: passwordPattern
});

const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().required().messages({
    'any.required': 'Old password is required'
  }),
  newPassword: passwordPattern
});

const changePasswordFirstLoginSchema = Joi.object({
  newPassword: passwordPattern
});

module.exports = {
  loginSchema,
  registerCompanySchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  changePasswordFirstLoginSchema
};
