/**
 * Standard Success Response Format
 * @param {*} data 
 * @param {string} message 
 * @param {Object} [pagination] 
 * @returns {Object}
 */
function success(data, message = 'Operation successful', pagination) {
  const response = {
    success: true,
    data,
    message
  };

  if (pagination !== undefined) {
    response.pagination = pagination;
  }

  return response;
}

/**
 * Standard Error Response Format
 * @param {string} code 
 * @param {string} message 
 * @param {*} [details] 
 * @returns {Object}
 */
function error(code, message, details) {
  const response = {
    success: false,
    error: {
      code,
      message
    }
  };

  if (details !== undefined) {
    response.error.details = details;
  }

  return response;
}

module.exports = {
  success,
  error
};
