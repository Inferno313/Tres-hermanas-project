import type { Role } from '../../lib/types';

const ROLE_STYLES: Record<Role, string> = {
  SERVER: 'bg-blue-100 text-blue-800 border-blue-300',
  BUSSER: 'bg-orange-100 text-orange-800 border-orange-300',
};

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${ROLE_STYLES[role]}`}
    >
      {role === 'SERVER' ? 'Server' : 'Busser'}
    </span>
  );
}

export default RoleBadge;
