import { useCallback, useRef, useState } from 'react';

const MAX_HISTORY = 10;

interface UndoRedoApi<T> {
  state: T;
  set: (next: T) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
}

/**
 * Generic undo/redo stack capped at MAX_HISTORY snapshots.
 * `set` pushes the *previous* state onto the undo stack and clears the redo stack.
 */
export function useUndoRedo<T>(initialState: T): UndoRedoApi<T> {
  const [state, setState] = useState<T>(initialState);
  const undoStack = useRef<T[]>([]);
  const redoStack = useRef<T[]>([]);
  // Force re-render when the stacks change so canUndo/canRedo stay accurate.
  const [, forceRender] = useState(0);

  const set = useCallback(
    (next: T) => {
      setState((prev) => {
        undoStack.current = [...undoStack.current, prev].slice(-MAX_HISTORY);
        redoStack.current = [];
        return next;
      });
      forceRender((n) => n + 1);
    },
    []
  );

  const undo = useCallback(() => {
    if (undoStack.current.length === 0) return;
    setState((current) => {
      const previous = undoStack.current[undoStack.current.length - 1];
      undoStack.current = undoStack.current.slice(0, -1);
      redoStack.current = [...redoStack.current, current].slice(-MAX_HISTORY);
      return previous;
    });
    forceRender((n) => n + 1);
  }, []);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    setState((current) => {
      const next = redoStack.current[redoStack.current.length - 1];
      redoStack.current = redoStack.current.slice(0, -1);
      undoStack.current = [...undoStack.current, current].slice(-MAX_HISTORY);
      return next;
    });
    forceRender((n) => n + 1);
  }, []);

  return {
    state,
    set,
    undo,
    redo,
    canUndo: undoStack.current.length > 0,
    canRedo: redoStack.current.length > 0,
    undoCount: undoStack.current.length,
    redoCount: redoStack.current.length,
  };
}

export default useUndoRedo;
