// wraps an async controller so a thrown error or rejected promise goes to the error middleware
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

module.exports = asyncHandler;
