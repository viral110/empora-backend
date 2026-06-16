const db = require('../config/database');

/**
 * Generate a sequential employee ID for a company for the current year.
 * Format: EMP-{YYYY}-{NNN} (e.g. EMP-2026-001, EMP-2026-002)
 *
 * @param {string} companyId 
 * @returns {Promise<string>} Generated sequential employee ID
 */
async function generateEmployeeId(companyId) {
  if (!companyId) {
    throw new Error('companyId is required to generate a sequential employee ID');
  }

  const year = new Date().getFullYear();
  const prefix = `EMP-${year}-`;

  // Query database for matching employee IDs of this company
  const records = await db('employees')
    .select('employee_id')
    .where('company_id', companyId)
    .andWhere('employee_id', 'like', `${prefix}%`);

  let maxSequence = 0;

  for (const record of records) {
    if (!record.employee_id) continue;
    
    // Splitting the ID to extract the sequence portion (e.g. ['EMP', '2026', '001'])
    const parts = record.employee_id.split('-');
    if (parts.length === 3) {
      const seqValue = parseInt(parts[2], 10);
      if (!isNaN(seqValue) && seqValue > maxSequence) {
        maxSequence = seqValue;
      }
    }
  }

  const nextSequence = maxSequence + 1;
  const paddedSequence = String(nextSequence).padStart(3, '0');

  return `${prefix}${paddedSequence}`;
}

module.exports = {
  generateEmployeeId
};
