const express = require('express');
const authController = require('./auth.controller');
const {
  loginSchema,
  registerCompanySchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  changePasswordFirstLoginSchema
} = require('./auth.validation');
const validate = require('../../middleware/validate');
const authenticateJWT = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimiter');
const upload = require('../../middleware/upload');

const router = express.Router();

const companyUploadFields = upload.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'gstCertificate', maxCount: 1 },
  { name: 'panCardDoc', maxCount: 1 },
  { name: 'cinCertificate', maxCount: 1 },
  { name: 'addressProof', maxCount: 1 },
  { name: 'directorIdProof', maxCount: 1 },
  { name: 'msmeCertificate', maxCount: 1 }
]);

// 1. POST /auth/login - Public (Stricter rate limiting)
router.post('/login', authLimiter, validate(loginSchema), authController.login);

// 2. POST /auth/register-company - Public (Stricter rate limiting, multipart/form-data)
router.post('/register-company', authLimiter, companyUploadFields, validate(registerCompanySchema), authController.registerCompany);

// 3. POST /auth/logout - Protected
router.post('/logout', authenticateJWT, authController.logout);

// 4. POST /auth/refresh-token - Public/Semi-protected
router.post('/refresh-token', validate(refreshTokenSchema), authController.refreshToken);

// 5. POST /auth/forgot-password - Public (Stricter rate limiting)
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), authController.forgotPassword);

// 6. POST /auth/reset-password - Public (Stricter rate limiting)
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), authController.resetPassword);

// 7. POST /auth/change-password - Protected
router.post('/change-password', authenticateJWT, validate(changePasswordSchema), authController.changePassword);

// 8. POST /auth/change-password-first-login - Protected
router.post('/change-password-first-login', authenticateJWT, validate(changePasswordFirstLoginSchema), authController.changePasswordFirstLogin);

// 9. GET /auth/me - Protected
router.get('/me', authenticateJWT, authController.getMe);

module.exports = router;
