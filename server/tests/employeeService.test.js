/**
 * Pure-logic tests for employeeService — only the parts that don't require a DB.
 */
const { buildEmployeeSearchWhere } = require('../src/services/employeeService');

describe('buildEmployeeSearchWhere', () => {
  it('always excludes soft-deleted rows', () => {
    expect(buildEmployeeSearchWhere({})).toEqual({ deletedAt: null });
  });

  it('filters by role when a valid role is given', () => {
    expect(buildEmployeeSearchWhere({ role: 'SERVER' })).toEqual({
      deletedAt: null,
      role: 'SERVER',
    });
  });

  it('ignores an invalid role value', () => {
    expect(buildEmployeeSearchWhere({ role: 'MANAGER' })).toEqual({ deletedAt: null });
  });

  it('maps isActive string params to booleans', () => {
    expect(buildEmployeeSearchWhere({ isActive: 'true' })).toEqual({
      deletedAt: null,
      isActive: true,
    });
    expect(buildEmployeeSearchWhere({ isActive: 'false' })).toEqual({
      deletedAt: null,
      isActive: false,
    });
  });

  it('adds a case-insensitive name search clause', () => {
    expect(buildEmployeeSearchWhere({ search: 'mar' })).toEqual({
      deletedAt: null,
      name: { contains: 'mar', mode: 'insensitive' },
    });
  });

  it('combines role, isActive, and search filters', () => {
    expect(buildEmployeeSearchWhere({ role: 'BUSSER', isActive: 'true', search: 'jen' })).toEqual({
      deletedAt: null,
      role: 'BUSSER',
      isActive: true,
      name: { contains: 'jen', mode: 'insensitive' },
    });
  });
});
