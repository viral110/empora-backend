const { error } = require('../utils/response');

/**
 * Reusable middleware to enforce that an employee can only access resources belonging to their own company.
 * Admins bypass this check.
 * 
 * @param {Function} lookupCompanyIdFn - Async function (req) that returns the company_id associated with the resource being accessed.
 */
const requireSameCompany = (lookupCompanyIdFn) => async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json(error('UNAUTHORIZED', 'Authentication required'));
    }

    // Admins are not restricted by company resource check in the same way (they manage the company)
    if (req.user.role === 'employee' || req.user.role === 'contractor') {
      const resourceCompanyId = await lookupCompanyIdFn(req);
      
      if (!resourceCompanyId) {
        return res.status(404).json(error('NOT_FOUND', 'Resource not found'));
      }

      if (req.user.companyId !== resourceCompanyId) {
        return res.status(403).json(error('FORBIDDEN', 'Access denied to this resource'));
      }
    }

    next();
  } catch (err) {
    next(err);
  }
};

module.exports = requireSameCompany;
