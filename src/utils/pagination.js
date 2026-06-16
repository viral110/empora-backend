/**
 * Parse pagination query parameters
 * @param {Object} query - Express request query object (req.query)
 * @returns {{page: number, limit: number, offset: number}}
 */
function parsePagination(query) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);

  if (isNaN(page) || page <= 0) {
    page = 1;
  }
  if (isNaN(limit) || limit <= 0) {
    limit = 20; // default limit
  } else if (limit > 100) {
    limit = 100; // cap limit to 100 max
  }

  const offset = (page - 1) * limit;

  return { page, limit, offset };
}

/**
 * Construct the standard pagination metadata object
 * @param {number} page 
 * @param {number} limit 
 * @param {number} total 
 * @returns {{page: number, limit: number, total: number, pages: number}}
 */
function getPaginationMetadata(page, limit, total) {
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    pages
  };
}

module.exports = {
  parsePagination,
  getPaginationMetadata
};
