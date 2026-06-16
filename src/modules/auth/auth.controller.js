const authService = require('./auth.service');
const { success } = require('../../utils/response');

/**
 * Handle POST /auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await authService.loginUser(email, password);
    res.status(200).json(success(result, 'Login successful'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/register-company (multipart/form-data)
 */
async function registerCompany(req, res, next) {
  try {
    const requiredFiles = ['logo', 'gstCertificate', 'panCardDoc', 'cinCertificate', 'addressProof', 'directorIdProof'];
    
    // Explicit validation that all required assets are present in the files payload
    for (const fileField of requiredFiles) {
      if (!req.files || !req.files[fileField] || req.files[fileField].length === 0) {
        const err = new Error(`File field "${fileField}" is required`);
        err.status = 400;
        err.code = 'VALIDATION_ERROR';
        throw err;
      }
    }

    const result = await authService.registerCompany(req.body, req.files);
    res.status(201).json(success(result, 'Company registered successfully. Credentials emailed.'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/logout
 */
async function logout(req, res, next) {
  try {
    const refreshToken = req.body.refreshToken;
    if (refreshToken) {
      await authService.logoutUser(refreshToken);
    }
    res.status(200).json(success(null, 'Logged out successfully'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/refresh-token
 */
async function refreshToken(req, res, next) {
  try {
    const { refreshToken } = req.body;
    const result = await authService.refreshTokens(refreshToken);
    res.status(200).json(success(result, 'Token refreshed successfully'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/forgot-password
 */
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const result = await authService.forgotPassword(email);
    res.status(200).json(success(null, result.message));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/reset-password
 */
async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    await authService.resetPassword(token, newPassword);
    res.status(200).json(success(null, 'Password reset successfully'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/change-password
 */
async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;
    const { userId, role } = req.user;
    await authService.changePassword(userId, role, oldPassword, newPassword);
    res.status(200).json(success(null, 'Password changed successfully'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle POST /auth/change-password-first-login
 */
async function changePasswordFirstLogin(req, res, next) {
  try {
    const { newPassword } = req.body;
    const { userId, role } = req.user;
    await authService.changePasswordFirstLogin(userId, role, newPassword);
    res.status(200).json(success(null, 'First login password change completed successfully'));
  } catch (err) {
    next(err);
  }
}

/**
 * Handle GET /auth/me
 */
async function getMe(req, res, next) {
  try {
    const { userId, role } = req.user;
    const profile = await authService.getUserProfile(userId, role);
    res.status(200).json(success({ user: profile }, 'User profile retrieved successfully'));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  registerCompany,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
  changePasswordFirstLogin,
  getMe
};
