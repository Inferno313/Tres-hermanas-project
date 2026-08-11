/**
 * Auth middleware — Clerk JWT verification.
 *
 * In development (NODE_ENV !== 'production') with no CLERK_SECRET_KEY set,
 * the middleware passes through with a mock user so the API is testable locally
 * without a Clerk account.
 *
 * In production, replace this with the official @clerk/express middleware:
 *   npm install @clerk/express
 *   const { clerkMiddleware, requireAuth } = require('@clerk/express')
 */

function requireAuth(req, res, next) {
  // Development bypass — allows testing without Clerk configured
  if (process.env.NODE_ENV !== 'production' && !process.env.CLERK_SECRET_KEY) {
    req.user = {
      clerkUserId: 'dev-manager-001',
      role: 'manager',
    };
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header' });
  }

  // TODO: Replace with real Clerk JWT verification when CLERK_SECRET_KEY is set.
  // Example (using @clerk/express):
  //   const { verifyToken } = require('@clerk/backend');
  //   const token = authHeader.split(' ')[1];
  //   const payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
  //   req.user = { clerkUserId: payload.sub };
  //   next();

  return res.status(501).json({ error: 'Auth not configured — set CLERK_SECRET_KEY' });
}

module.exports = { requireAuth };
