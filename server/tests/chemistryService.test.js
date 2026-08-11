const {
  normalizePair,
  pairKey,
  buildRiskMap,
  getPairRisk,
  buildMatrix,
} = require('../src/services/chemistryService');

describe('chemistryService', () => {
  test('normalizePair sorts ids consistently regardless of input order', () => {
    expect(normalizePair('b', 'a')).toEqual(['a', 'b']);
    expect(normalizePair('a', 'b')).toEqual(['a', 'b']);
  });

  test('pairKey is direction-independent', () => {
    expect(pairKey('a', 'b')).toBe(pairKey('b', 'a'));
  });

  test('buildRiskMap and getPairRisk resolve regardless of argument order', () => {
    const map = buildRiskMap([{ employeeAId: 'a', employeeBId: 'b', riskLevel: 'RED' }]);
    expect(getPairRisk(map, 'a', 'b')).toBe('RED');
    expect(getPairRisk(map, 'b', 'a')).toBe('RED');
  });

  test('getPairRisk defaults to GREEN for unrated pairs', () => {
    const map = buildRiskMap([]);
    expect(getPairRisk(map, 'x', 'y')).toBe('GREEN');
  });

  test('buildMatrix returns employees and a sorted-key pairs map', () => {
    const employees = [{ id: 'b', name: 'Bob' }, { id: 'a', name: 'Alice' }];
    const scores = [{ employeeAId: 'a', employeeBId: 'b', riskLevel: 'YELLOW' }];
    const matrix = buildMatrix(employees, scores);
    expect(matrix.employees).toEqual([{ id: 'b', name: 'Bob' }, { id: 'a', name: 'Alice' }]);
    expect(matrix.pairs['a-b']).toBe('YELLOW');
  });
});
