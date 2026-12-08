/**
 * Centralized 404 and error handling middleware for Express 5.
 */

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const payload = {
    success: false,
    message: err.message || "Internal server error",
  };
  if (err.details) {
    payload.details = err.details;
  }
  if (statusCode >= 500 && process.env.NODE_ENV !== "test") {
    console.error("[Server Error]", err);
  }
  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
