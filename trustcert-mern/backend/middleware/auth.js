const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET || "trustcert-dev-secret-change-me";

// Verifies the JWT sent by the frontend and attaches the institution's
// identity to req.institution. All routes that need to know "which
// institution is this" use this middleware.
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Missing authentication token" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.institution = {
      institutionId: payload.institutionId,
      name: payload.name,
      role: payload.role || "institution",
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Role-based access control (RBAC).
// Usage: router.get("/path", requireAuth, requireRole("admin"), handler)
function requireRole(...allowedRoles) {
  return function (req, res, next) {
    const role = req.institution?.role;
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({ error: "You do not have permission to access this resource" });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
