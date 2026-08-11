interface UndoRedoBarProps {
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  onUndo: () => void;
  onRedo: () => void;
}

export function UndoRedoBar({ canUndo, canRedo, undoCount, onUndo, onRedo }: UndoRedoBarProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo last move"
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-50"
      >
        ↶ Undo
      </button>
      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo last undone move"
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-slate-50"
      >
        ↷ Redo
      </button>
      <span className="text-xs text-slate-400">{undoCount}/10 steps</span>
    </div>
  );
}

export default UndoRedoBar;
