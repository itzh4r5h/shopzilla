// every response (success and error) has the same shape:
// { data: <anything> | null, message: <string> | null, isError: <boolean> }
const sendResponse = (res, statusCode, { data = null, message = null } = {}) => {
  return res.status(statusCode).json({
    data,
    message,
    isError: statusCode >= 400,
  });
};

module.exports = { sendResponse };
