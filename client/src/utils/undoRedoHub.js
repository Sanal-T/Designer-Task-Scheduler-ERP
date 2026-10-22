// client/src/utils/undoRedoHub.js
// Universal system-wide Undo & Redo dispatch hub

/**
 * Record an undoable and redoable edit action anywhere in the application.
 * @param {Object} action
 * @param {string} action.label - Description of the action performed (e.g. "Updated Admin & HR reporting line")
 * @param {string} [action.undoLabel] - Message when undone
 * @param {string} [action.redoLabel] - Message when redone
 * @param {Function} action.undo - Async or sync function to revert the change
 * @param {Function} action.redo - Async or sync function to re-apply the change
 */
export function recordSystemEdit({
  label,
  undoLabel,
  redoLabel,
  undo,
  redo,
  type = 'SYSTEM_CUSTOM_EDIT',
  ...rest
}) {
  if (typeof window === 'undefined') return;

  const payload = {
    id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    type,
    label: label || 'Modified system configuration',
    undoLabel: undoLabel || (label ? `Undone: ${label}` : 'Action undone'),
    redoLabel: redoLabel || (label ? `Redone: ${label}` : 'Action redone'),
    undo,
    redo,
    timestamp: Date.now(),
    timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    ...rest
  };

  if (typeof window.pushSystemUndoAction === 'function') {
    window.pushSystemUndoAction(payload);
  } else {
    window.dispatchEvent(new CustomEvent('system_push_undo', { detail: payload }));
  }
}

/**
 * Trigger system-wide Undo (equivalent to Ctrl+Z)
 */
export function triggerSystemUndo() {
  if (typeof window !== 'undefined' && typeof window.systemUndo === 'function') {
    window.systemUndo();
  }
}

/**
 * Trigger system-wide Redo (equivalent to Ctrl+Y / Ctrl+Shift+Z)
 */
export function triggerSystemRedo() {
  if (typeof window !== 'undefined' && typeof window.systemRedo === 'function') {
    window.systemRedo();
  }
}
