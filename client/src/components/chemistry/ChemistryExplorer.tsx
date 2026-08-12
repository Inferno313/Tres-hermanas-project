import { useState } from 'react';
import type { Employee } from '../../lib/types';
import { ChemistryRelationships } from './ChemistryRelationships';
import { ChemistryRoster } from './ChemistryRoster';

export function ChemistryExplorer() {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  if (selectedEmployee) {
    return (
      <ChemistryRelationships selectedEmployee={selectedEmployee} onBack={() => setSelectedEmployee(null)} />
    );
  }

  return <ChemistryRoster onSelect={setSelectedEmployee} />;
}

export default ChemistryExplorer;
