import type { RiskLevel } from '../lib/types';

export interface ChemistryGroup<T> {
  key: 'GREEN' | 'YELLOW' | 'RED' | 'UNRATED';
  title: string;
  items: T[];
}

/**
 * Buckets a list of "other employees" (paired with a selected employee) into
 * the four compatibility sections shown in the relationships view.
 */
export function groupByRisk<T>(
  items: T[],
  riskLevelFor: (item: T) => RiskLevel | undefined
): ChemistryGroup<T>[] {
  const groups: ChemistryGroup<T>[] = [
    { key: 'GREEN', title: 'Works well with', items: [] },
    { key: 'YELLOW', title: 'Some friction', items: [] },
    { key: 'RED', title: 'Avoid pairing', items: [] },
    { key: 'UNRATED', title: 'Not yet rated', items: [] },
  ];

  const byKey = Object.fromEntries(groups.map((g) => [g.key, g])) as Record<string, ChemistryGroup<T>>;

  for (const item of items) {
    const risk = riskLevelFor(item) ?? 'UNRATED';
    byKey[risk].items.push(item);
  }

  return groups;
}
