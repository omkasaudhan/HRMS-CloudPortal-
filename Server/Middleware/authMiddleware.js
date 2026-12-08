const { HttpError } = require("../Utils/httpHelpers");
const { verifyToken } = require("../Utils/security");

function extractBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * Attaches decoded user claims to req.user when a valid Bearer token is present.
 */
function attachAuthUser(req, _res, next) {
  const token = extractBearerToken(req);
  if (token) {
    const claims = verifyToken(token);
    if (claims) {
      req.user = claims;
    }
  }
  next();
}

/**
 * Rejects unauthenticated requests with 401 Unauthorized.
 */
function requireAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(new HttpError(401, "Authentication token is required."));
  }
  const claims = verifyToken(token);
  if (!claims) {
    return next(new HttpError(401, "Invalid or expired authentication token."));
  }
  req.user = claims;
  return next();
}

module.exports = {
  attachAuthUser,
  requireAuth,
};
