import { useState } from 'react';
import { BroadcastComposer } from '../components/broadcasts/BroadcastComposer';
import { BroadcastHistoryList } from '../components/broadcasts/BroadcastHistoryList';

export function BroadcastsPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-xl font-semibold text-slate-900">Broadcast SMS</h1>
      <BroadcastComposer onSent={() => setRefreshKey((k) => k + 1)} />
      <BroadcastHistoryList refreshKey={refreshKey} />
    </div>
  );
}

export default BroadcastsPage;
