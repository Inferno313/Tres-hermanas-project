import type { BroadcastRecipientResult, BroadcastRecipientStatus } from '../../lib/types';

const STATUS_STYLES: Record<BroadcastRecipientStatus, string> = {
  SENT: 'bg-green-100 text-green-800 border-green-300',
  FAILED: 'bg-red-100 text-red-800 border-red-300',
  SKIPPED: 'bg-gray-100 text-gray-600 border-gray-300',
  PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
};

const STATUS_LABELS: Record<BroadcastRecipientStatus, string> = {
  SENT: 'Sent',
  FAILED: 'Failed',
  SKIPPED: 'Skipped',
  PENDING: 'Pending',
};

function StatusPill({ status }: { status: BroadcastRecipientStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

interface Props {
  recipients: BroadcastRecipientResult[];
}

export function BroadcastResultList({ recipients }: Props) {
  const sentCount = recipients.filter((r) => r.status === 'SENT').length;
  const failedCount = recipients.filter((r) => r.status === 'FAILED').length;
  const skippedCount = recipients.filter((r) => r.status === 'SKIPPED').length;

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-slate-700">
        Sent {sentCount} · Failed {failedCount} · Skipped (no phone) {skippedCount}
      </p>
      <div className="max-h-64 overflow-y-auto rounded-md border border-slate-200">
        {recipients.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 text-sm last:border-b-0"
          >
            <div>
              <p className="font-medium text-slate-800">{r.employee?.name ?? r.employeeId}</p>
              <p className="text-xs text-slate-500">
                {r.phoneSnapshot ?? r.employee?.phone ?? 'No phone on file'}
                {r.status === 'FAILED' && r.errorMessage ? ` — ${r.errorMessage}` : ''}
              </p>
            </div>
            <StatusPill status={r.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default BroadcastResultList;
