const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/database');
const storageService = require('../../services/storageService');
const emailService = require('../../services/emailService');

/**
 * Standard factory helper to build custom Error instances with attached HTTP status codes.
 */
function createError(message, status, code) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Handle user credentials verification and session tokens generation.
 */
async function loginUser(email, password) {
  let user = null;
  let role = null;
  let companyId = null;

  // 1. Search company records
  const company = await db('companies').where('email', email).first();
  if (company) {
    user = company;
    role = 'admin';
    companyId = company.id;
  } else {
    // 2. Search employee records
    const employee = await db('employees').where('email', email).first();
    if (employee) {
      user = employee;
      role = employee.role; // 'employee' or 'contractor'
      companyId = employee.company_id;
    }
  }

  if (!user) {
    throw createError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  // 3. Status checks
  if (user.status === 'inactive' || user.status === 'suspended' || user.status === 'deleted') {
    throw createError('Your account is inactive, suspended, or deleted', 403, 'ACCOUNT_DISABLED');
  }

  // 4. Verify password
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw createError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  // 5. Update last login timestamp
  const now = new Date();
  if (role === 'admin') {
    await db('companies').where('id', user.id).update({ last_login: now });
  } else {
    await db('employees').where('id', user.id).update({ last_login: now });
  }

  // 6. Generate access and refresh tokens
  const tokenService = require('../../services/tokenService');
  const accessToken = tokenService.generateAccessToken({
    userId: user.id,
    role: role,
    companyId: companyId
  });
  const refreshToken = await tokenService.generateRefreshToken(user.id, role);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      fullName: role === 'admin' ? user.company_name : user.full_name,
      role: role,
      isFirstLogin: Boolean(user.is_first_login),
      status: user.status
    }
  };
}

/**
 * Handle new company registration, document upload to Supabase, and sending email credentials.
 */
async function registerCompany(body, files) {
  const {
    companyName,
    email,
    industryType,
    gstNumber,
    cinNumber,
    panNumber,
    companyAddress,
    contactNumber
  } = body;

  // Validate duplicate email globally
  const companyExists = await db('companies').where('email', email).first();
  const employeeExists = await db('employees').where('email', email).first();
  if (companyExists || employeeExists) {
    throw createError('Email address is already registered', 409, 'CONFLICT');
  }

  const companyId = uuidv4();
  const fileUrls = {};

  const fileFields = [
    { fieldName: 'logo', dbColumn: 'company_logo', required: true },
    { fieldName: 'gstCertificate', dbColumn: 'gst_certificate', required: true },
    { fieldName: 'panCardDoc', dbColumn: 'pan_card_doc', required: true },
    { fieldName: 'cinCertificate', dbColumn: 'cin_certificate', required: true },
    { fieldName: 'addressProof', dbColumn: 'address_proof', required: true },
    { fieldName: 'directorIdProof', dbColumn: 'director_id_proof', required: true },
    { fieldName: 'msmeCertificate', dbColumn: 'msme_certificate', required: false }
  ];

  // Upload required/optional files to Supabase
  for (const field of fileFields) {
    const fileArray = files && files[field.fieldName];
    if (fileArray && fileArray.length > 0) {
      const file = fileArray[0];
      const extension = file.originalname.split('.').pop();
      const filePath = `${companyId}/${field.fieldName}_${Date.now()}.${extension}`;

      const publicUrl = await storageService.uploadFile(
        'company-assets',
        filePath,
        file.buffer,
        file.mimetype
      );
      fileUrls[field.dbColumn] = publicUrl;
    } else {
      if (field.required) {
        throw createError(`File "${field.fieldName}" is required`, 400, 'VALIDATION_ERROR');
      }
      fileUrls[field.dbColumn] = null;
    }
  }

  // Generate temp credentials and password hash (cost 12)
  const tempPassword = crypto.randomBytes(6).toString('hex'); // 12-char hex password
  const passwordHash = await bcrypt.hash(tempPassword, 12);

  const companyRecord = {
    id: companyId,
    company_name: companyName,
    email,
    phone: contactNumber,
    password_hash: passwordHash,
    status: 'unverified',
    industry_type: industryType,
    gst_number: gstNumber,
    cin_number: cinNumber,
    pan_number: panNumber,
    company_address: companyAddress,
    ...fileUrls,
    is_first_login: true,
    profile_completed: false,
    created_at: new Date(),
    updated_at: new Date()
  };

  await db('companies').insert(companyRecord);

  // Send credential email (fails gracefully in logger if email SMTP breaks)
  try {
    await emailService.sendCredentialsEmail(email, companyName, tempPassword);
  } catch (err) {
    console.error('[Welcome Email Failure]:', err.message);
  }

  return {
    company: {
      id: companyId,
      companyName,
      email,
      phone: contactNumber,
      status: 'unverified'
    },
    message: 'Company registered successfully. Credentials emailed.'
  };
}

/**
 * Revoke the user's refresh token.
 */
async function logoutUser(refreshToken) {
  const tokenService = require('../../services/tokenService');
  await tokenService.revokeRefreshToken(refreshToken);
  return true;
}

/**
 * Verify refresh token, rotate it, and generate a new access token.
 */
async function refreshTokens(refreshToken) {
  const tokenService = require('../../services/tokenService');
  const decoded = await tokenService.verifyRefreshToken(refreshToken);

  let companyId = null;
  if (decoded.role === 'admin') {
    const company = await db('companies').where('id', decoded.userId).first();
    if (!company) throw createError('Associated company not found', 404, 'NOT_FOUND');
    companyId = company.id;
  } else {
    const employee = await db('employees').where('id', decoded.userId).first();
    if (!employee) throw createError('Associated employee not found', 404, 'NOT_FOUND');
    companyId = employee.company_id;
  }

  // Revoke old token and generate a new token pair
  await tokenService.revokeRefreshToken(refreshToken);
  const newRefreshToken = await tokenService.generateRefreshToken(decoded.userId, decoded.role);
  const newAccessToken = tokenService.generateAccessToken({
    userId: decoded.userId,
    role: decoded.role,
    companyId
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken
  };
}

/**
 * Trigger forgot password email with a short-lived token.
 */
async function forgotPassword(email) {
  let user = await db('companies').where('email', email).first();
  let role = 'admin';

  if (!user) {
    user = await db('employees').where('email', email).first();
    role = user ? user.role : null;
  }

  if (user) {
    const jwt = require('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'your-very-long-secret-key';
    
    // Create short-lived token (1h)
    const resetToken = jwt.sign(
      { userId: user.id, role, purpose: 'reset' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const resetLink = `${process.env.FRONTEND_URL || 'https://empora.com'}/reset-password?token=${resetToken}`;
    
    try {
      await emailService.sendPasswordResetEmail(email, resetLink);
    } catch (err) {
      console.error('[Password Reset Email Failure]:', err.message);
    }
  }

  // Always return success message to prevent user enumeration
  return {
    message: 'If the email exists in our system, a password reset link has been sent.'
  };
}

/**
 * Update password using a verified forgot-password token.
 */
async function resetPassword(token, newPassword) {
  const jwt = require('jsonwebtoken');
  const JWT_SECRET = process.env.JWT_SECRET || 'your-very-long-secret-key';
  
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    throw createError('Invalid or expired reset token', 400, 'INVALID_TOKEN');
  }

  if (decoded.purpose !== 'reset') {
    throw createError('Invalid token scope', 400, 'INVALID_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  if (decoded.role === 'admin') {
    await db('companies').where('id', decoded.userId).update({ password_hash: passwordHash });
  } else {
    await db('employees').where('id', decoded.userId).update({ password_hash: passwordHash });
  }

  // Force re-login: Revoke all refresh tokens for this user
  await db('refresh_tokens').where('user_id', decoded.userId).delete();

  return true;
}

/**
 * Handle password changes for active user sessions.
 */
async function changePassword(userId, role, oldPassword, newPassword) {
  let user;
  if (role === 'admin') {
    user = await db('companies').where('id', userId).first();
  } else {
    user = await db('employees').where('id', userId).first();
  }

  if (!user) {
    throw createError('User record not found', 404, 'NOT_FOUND');
  }

  // Compare old password hash
  const isMatch = await bcrypt.compare(oldPassword, user.password_hash);
  if (!isMatch) {
    throw createError('Incorrect old password', 400, 'INVALID_CREDENTIALS');
  }

  // Save new password hash (cost 12)
  const newHash = await bcrypt.hash(newPassword, 12);
  if (role === 'admin') {
    await db('companies').where('id', userId).update({ password_hash: newHash });
  } else {
    await db('employees').where('id', userId).update({ password_hash: newHash });
  }

  return true;
}

/**
 * Handle password updates for first logins and clears the forced-reset flag.
 */
async function changePasswordFirstLogin(userId, role, newPassword) {
  let user;
  if (role === 'admin') {
    user = await db('companies').where('id', userId).first();
  } else {
    user = await db('employees').where('id', userId).first();
  }

  if (!user) {
    throw createError('User record not found', 404, 'NOT_FOUND');
  }

  if (!user.is_first_login) {
    throw createError('Password change on first login is already completed or not required', 400, 'BAD_REQUEST');
  }

  const newHash = await bcrypt.hash(newPassword, 12);

  if (role === 'admin') {
    await db('companies').where('id', userId).update({
      password_hash: newHash,
      is_first_login: false
    });
  } else {
    await db('employees').where('id', userId).update({
      password_hash: newHash,
      is_first_login: false
    });
  }

  return true;
}

/**
 * Fetch profiles from the correct database table depending on the user's role.
 */
async function getUserProfile(userId, role) {
  let profile = null;
  if (role === 'admin') {
    profile = await db('companies')
      .select('id', 'company_name', 'email', 'phone', 'status', 'industry_type', 'gst_number', 'cin_number', 'pan_number', 'company_address', 'company_logo', 'is_first_login', 'profile_completed', 'shift_start', 'shift_end', 'created_at', 'updated_at', 'last_login')
      .where('id', userId)
      .first();
  } else {
    profile = await db('employees')
      .select('id', 'employee_id', 'full_name', 'email', 'phone', 'role', 'employee_type', 'current_ctc', 'status', 'company_id', 'department', 'designation', 'shift_start', 'shift_end', 'profile_image', 'pan_card', 'aadhaar_card', 'cv_url', 'profile_completed', 'doc_verification_status', 'is_first_login', 'sick_allowance', 'casual_allowance', 'earned_allowance', 'created_at', 'updated_at', 'last_login')
      .where('id', userId)
      .first();
  }

  if (!profile) {
    throw createError('User profile not found', 404, 'NOT_FOUND');
  }

  return profile;
}

module.exports = {
  loginUser,
  registerCompany,
  logoutUser,
  refreshTokens,
  forgotPassword,
  resetPassword,
  changePassword,
  changePasswordFirstLogin,
  getUserProfile
};
