const supabase = require('../config/supabase');

const SUPPORTED_BUCKETS = [
  'company-assets',
  'employee-cvs',
  'employee-documents',
  'profile-images'
];

/**
 * Guard to ensure file operations are scoped to supported buckets.
 * @param {string} bucket 
 */
function validateBucket(bucket) {
  if (!SUPPORTED_BUCKETS.includes(bucket)) {
    throw new Error(`Unsupported storage bucket: "${bucket}". Allowed buckets: ${SUPPORTED_BUCKETS.join(', ')}`);
  }
}

/**
 * Upload a file buffer to Supabase Storage.
 * @param {string} bucket - Target bucket name
 * @param {string} path - Remote path where file should be stored
 * @param {Buffer} buffer - File buffer
 * @param {string} mimeType - File mime type
 * @returns {Promise<string>} Public URL of the uploaded file
 */
async function uploadFile(bucket, path, buffer, mimeType) {
  validateBucket(bucket);

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(path, buffer, {
      contentType: mimeType,
      upsert: true
    });

  if (error) {
    throw error;
  }

  const { data: urlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(path);

  if (!urlData || !urlData.publicUrl) {
    throw new Error('Failed to resolve public URL from storage provider');
  }

  return urlData.publicUrl;
}

/**
 * Delete a file from Supabase Storage.
 * @param {string} bucket - Target bucket name
 * @param {string} path - Remote path of the file to delete
 * @returns {Promise<boolean>} Resolves to true on success
 */
async function deleteFile(bucket, path) {
  validateBucket(bucket);

  const { data, error } = await supabase.storage
    .from(bucket)
    .remove([path]);

  if (error) {
    throw error;
  }

  return true;
}

module.exports = {
  uploadFile,
  deleteFile,
  SUPPORTED_BUCKETS
};
