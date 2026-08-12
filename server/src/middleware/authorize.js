/**
 * Role-based access control — must run after requireAuth (server/src/middleware/auth.js),
 * which populates req.user. Today req.user.role only ever comes from the dev-mode mock
 * ('manager'); once real Clerk auth is wired up, that flow should resolve the
 * authenticated Employee's `accessLevel` (schema.prisma) into req.user.role so this
 * middleware keeps working unchanged.
 */
function requireRole(...allowedRoles) {
  const allowed = allowedRoles.map((role) => role.toLowerCase());

  return function (req, res, next) {
    const role = req.user?.role?.toLowerCase();
    if (!role || !allowed.includes(role)) {
      return res.status(403).json({ error: `Forbidden — requires role: ${allowedRoles.join(', ')}` });
    }
    next();
  };
}

module.exports = { requireRole };
