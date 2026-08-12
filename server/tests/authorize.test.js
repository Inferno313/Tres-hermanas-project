/**
 * Tres Hermanas — RBAC Middleware Unit Tests
 * Pure-logic only: requireRole, using mock req/res/next. No network calls, no DB.
 */
const { requireRole } = require('../src/middleware/authorize');

function mockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe('requireRole', () => {
  test('calls next() when the user has an allowed role', () => {
    const req = { user: { role: 'manager' } };
    const res = mockRes();
    const next = jest.fn();

    requireRole('manager')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBeNull();
  });

  test('is case-insensitive on both the role and req.user.role', () => {
    const req = { user: { role: 'Manager' } };
    const res = mockRes();
    const next = jest.fn();

    requireRole('MANAGER')(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  test('403s when req.user.role is missing', () => {
    const req = { user: {} };
    const res = mockRes();
    const next = jest.fn();

    requireRole('manager')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  test('403s when req.user is missing entirely', () => {
    const req = {};
    const res = mockRes();
    const next = jest.fn();

    requireRole('manager')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  test('403s when the role is not in the allowed list', () => {
    const req = { user: { role: 'staff' } };
    const res = mockRes();
    const next = jest.fn();

    requireRole('manager', 'owner')(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toContain('manager, owner');
  });
});
