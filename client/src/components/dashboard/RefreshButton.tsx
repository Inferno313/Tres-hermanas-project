interface Props {
  isLoading: boolean;
  lastRefreshed: Date | null;
  onRefresh: () => void;
}

export function RefreshButton({ isLoading, lastRefreshed, onRefresh }: Props) {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      {lastRefreshed && (
        <span>
          Last refreshed{' '}
          {lastRefreshed.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </span>
      )}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoading}
        aria-label="Refresh dashboard"
        className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {isLoading && (
          <span
            className="h-3 w-3 animate-spin rounded-full border-2 border-slate-400 border-t-transparent"
            aria-hidden="true"
          />
        )}
        {isLoading ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>
  );
}

export default RefreshButton;
