import { useState } from 'react';

interface PublishBarProps {
  disabled: boolean;
  isPublishing: boolean;
  onPublish: () => Promise<void> | void;
}

export function PublishBar({ disabled, isPublishing, onPublish }: PublishBarProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled || isPublishing}
        onClick={() => setConfirming(true)}
        className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-800"
      >
        {isPublishing ? 'Publishing…' : 'Publish Schedule'}
      </button>

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm publish schedule"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 className="text-base font-semibold text-slate-900">Publish this schedule?</h2>
            <p className="mt-2 text-sm text-slate-600">
              All shifts will be locked and employees will be notified. This cannot be undone
              from this screen.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirming(false);
                  await onPublish();
                }}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PublishBar;
