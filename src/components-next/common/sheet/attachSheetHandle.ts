import type { ForwardedRef } from 'react';

type Stack<T> = { handles: T[] };

// One stack per shared ref object. Several screens mount a Sheet bound to the
// same ref from RefsContext (the conversation list and a pushed chat screen both
// render the actions sheet, for example). A plain ref assignment would point the
// ref at the last sheet mounted and clear it when that sheet unmounts, leaving
// the screen underneath with a null ref, so its buttons silently did nothing.
const stacks = new WeakMap<object, Stack<unknown>>();

/**
 * Binds a sheet's imperative handle to a forwarded ref and returns the cleanup.
 * The most recently mounted sheet owns a shared object ref; when it unmounts,
 * the ref goes back to the sheet mounted before it instead of becoming null.
 */
export function attachSheetHandle<T>(ref: ForwardedRef<T>, handle: T): () => void {
  if (!ref) {
    return () => {};
  }

  if (typeof ref === 'function') {
    ref(handle);
    return () => ref(null);
  }

  let stack = stacks.get(ref) as Stack<T> | undefined;
  if (!stack) {
    stack = { handles: [] };
    stacks.set(ref, stack as Stack<unknown>);
  }
  const owned = stack;
  owned.handles.push(handle);
  ref.current = handle;

  return () => {
    const index = owned.handles.lastIndexOf(handle);
    if (index !== -1) {
      owned.handles.splice(index, 1);
    }
    ref.current = owned.handles.length > 0 ? owned.handles[owned.handles.length - 1] : null;
  };
}
