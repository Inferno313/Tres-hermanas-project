import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';

interface CopyWeekBarProps {
  disabled: boolean;
  isCopying: boolean;
  weekStartDate: string | null;
  onCopy: () => Promise<void> | void;
}

// Lets a manager duplicate the currently open week — every day's Lunch/Dinner
// boxes and employee assignments — into a fresh draft for the following week.
export function CopyWeekBar({ disabled, isCopying, weekStartDate, onCopy }: CopyWeekBarProps) {
  const [confirming, setConfirming] = useState(false);
  const nextWeekLabel = weekStartDate ? format(addDays(parseISO(weekStartDate), 7), 'MMM d, yyyy') : '';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={disabled || isCopying}
        onClick={() => setConfirming(true)}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-50"
      >
        {isCopying ? 'Copying…' : 'Copy to Next Week'}
      </button>

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm copy schedule to next week"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
            <h2 className="text-base font-semibold text-slate-900">Copy this schedule to next week?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Every day&apos;s Lunch and Dinner layout — servers, bussers, and their assignments — will
              be duplicated into a new draft for the week of {nextWeekLabel}. You can still edit it
              afterward.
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
                  await onCopy();
                }}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Copy Schedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CopyWeekBar;
