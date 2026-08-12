import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Broadcast } from '../../lib/types';
import { BroadcastResultList } from './BroadcastResultList';

interface Props {
  refreshKey: number;
}

export function BroadcastHistoryList({ refreshKey }: Props) {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Broadcast | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get('/broadcasts')
      .then(({ data }) => {
        if (!cancelled) setBroadcasts(data.broadcasts);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(id);
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/broadcasts/${id}`);
      setDetail(data.broadcast);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Broadcast History</h2>

      {loading && <p className="text-sm text-slate-500">Loading…</p>}
      {!loading && broadcasts.length === 0 && (
        <p className="text-sm text-slate-500">No broadcasts sent yet.</p>
      )}

      <div className="flex flex-col gap-2">
        {broadcasts.map((b) => (
          <div key={b.id} className="rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => toggleExpand(b.id)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
            >
              <div className="min-w-0">
                <p className="text-xs text-slate-500">{format(new Date(b.createdAt), 'MMM d, yyyy h:mm a')}</p>
                <p className="truncate font-medium text-slate-800">{b.message}</p>
              </div>
              <p className="shrink-0 whitespace-nowrap text-xs text-slate-500">
                Sent {b.sentCount} · Failed {b.failedCount} · Skipped {b.skippedCount}
              </p>
            </button>

            {expandedId === b.id && (
              <div className="border-t border-slate-200 p-3">
                {detailLoading && <p className="text-sm text-slate-500">Loading details…</p>}
                {!detailLoading && detail?.recipients && <BroadcastResultList recipients={detail.recipients} />}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default BroadcastHistoryList;
