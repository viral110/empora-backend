const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your-very-long-secret-key';
const JWT_ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m';
const JWT_REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '30d';

/**
 * Helper to parse standard string duration (e.g. "30d", "15m", "24h") to milliseconds.
 * @param {string} durationStr 
 * @returns {number} duration in milliseconds
 */
function parseDuration(durationStr) {
  const match = durationStr.match(/^(\d+)([smhd])$/);
  if (!match) {
    return 30 * 24 * 60 * 60 * 1000; // default 30 days
  }
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's': return value * 1000;
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: return 30 * 24 * 60 * 60 * 1000;
  }
}

/**
 * Generate a JWT access token.
 * @param {Object} payload - { userId, role, companyId }
 * @returns {string} Signed JWT Access Token
 */
function generateAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_ACCESS_EXPIRES });
}

/**
 * Generate a random refresh token, save its bcrypt hash to the DB, and return the raw composite string.
 * @param {string} userId 
 * @param {string} role 
 * @returns {Promise<string>} Composite raw token 'tokenId.randomSecret'
 */
async function generateRefreshToken(userId, role) {
  const tokenId = uuidv4();
  const randomSecret = crypto.randomBytes(32).toString('hex');
  const compositeToken = `${tokenId}.${randomSecret}`;

  // Hash the random secret part
  const tokenHash = await bcrypt.hash(randomSecret, 10);
  const durationMs = parseDuration(JWT_REFRESH_EXPIRES);
  const expiresAt = new Date(Date.now() + durationMs);

  await db('refresh_tokens').insert({
    id: tokenId,
    user_id: userId,
    user_role: role,
    token_hash: tokenHash,
    expires_at: expiresAt,
    created_at: new Date()
  });

  return compositeToken;
}

/**
 * Verify a JWT access token.
 * @param {string} token 
 * @returns {Object} Decoded payload
 */
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Verify a database-backed refresh token.
 * @param {string} token - Composite raw token 'tokenId.randomSecret'
 * @returns {Promise<{userId: string, role: string}>} Decoded user info
 */
async function verifyRefreshToken(token) {
  if (!token || typeof token !== 'string') {
    throw new Error('Invalid refresh token format');
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new Error('Invalid refresh token structure');
  }

  const [tokenId, secret] = parts;

  // Retrieve matching DB record
  const record = await db('refresh_tokens').where('id', tokenId).first();
  if (!record) {
    throw new Error('Refresh token not found or revoked');
  }

  // Check expiration date
  if (new Date(record.expires_at) < new Date()) {
    // Delete expired token from database
    await db('refresh_tokens').where('id', tokenId).delete();
    throw new Error('Refresh token expired');
  }

  // Compare bcrypt hashes
  const isValid = await bcrypt.compare(secret, record.token_hash);
  if (!isValid) {
    throw new Error('Invalid refresh token credential');
  }

  return {
    userId: record.user_id,
    role: record.user_role
  };
}

/**
 * Revoke (delete) a refresh token.
 * @param {string} token - Composite raw token
 * @returns {Promise<boolean>}
 */
async function revokeRefreshToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [tokenId] = parts;

  const deletedCount = await db('refresh_tokens').where('id', tokenId).delete();
  return deletedCount > 0;
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeRefreshToken
};
