/**
 * Tres Hermanas — Chemistry Scoring Service (Feature 2)
 *
 * Standalone utilities for the chemistry routes/UI. Scores are directional-
 * agnostic: a pair is always normalized so the lexicographically lower id is
 * employeeAId. This is a conceptual duplicate of the private helpers inside
 * services/schedulingEngine.js (which the engine uses internally) — kept
 * separate so routes/UI don't reach into the engine's internals.
 */

/**
 * Sort two employee ids so storage/lookup is direction-independent.
 * Returns [employeeAId, employeeBId] with the lower id first.
 */
function normalizePair(idA, idB) {
  return idA < idB ? [idA, idB] : [idB, idA];
}

function pairKey(idA, idB) {
  const [a, b] = normalizePair(idA, idB);
  return `${a}-${b}`;
}

/**
 * Build a Map<"idA-idB", RiskLevel> from ChemistryScore rows for O(1) lookup.
 */
function buildRiskMap(chemistryScores) {
  const map = new Map();
  for (const score of chemistryScores) {
    map.set(pairKey(score.employeeAId, score.employeeBId), score.riskLevel);
  }
  return map;
}

/**
 * Look up the risk level for a pair. Unrated pairs default to GREEN — the
 * same convention used by schedulingEngine.js.
 */
function getPairRisk(riskMap, idA, idB) {
  return riskMap.get(pairKey(idA, idB)) || 'GREEN';
}

/**
 * Build an N×N adjacency payload for the ChemistryMatrix UI:
 * { employees: [{id,name}], pairs: { "idA-idB": "RED", ... } }
 */
function buildMatrix(employees, chemistryScores) {
  const pairs = {};
  for (const score of chemistryScores) {
    pairs[pairKey(score.employeeAId, score.employeeBId)] = score.riskLevel;
  }
  return {
    employees: employees.map((e) => ({ id: e.id, name: e.name })),
    pairs,
  };
}

module.exports = { normalizePair, pairKey, buildRiskMap, getPairRisk, buildMatrix };
