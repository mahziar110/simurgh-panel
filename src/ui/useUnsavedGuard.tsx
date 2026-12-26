import { useCallback, useRef } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { getSessionKey } from '../api/tokens';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * Asks before leaving a form with unsaved changes. Render `dialog`, and call
 * `allow` before moving on after a save.
 */
export function useUnsavedGuard(dirty: boolean) {
  const allowed = useRef(false);
  const blocker = useBlocker(({ currentLocation: from, nextLocation: to }) =>
    dirty && !allowed.current && getSessionKey() !== null
    && (from.pathname !== to.pathname || from.search !== to.search));

  useBeforeUnload(useCallback((event) => {
    if (dirty && getSessionKey() !== null) event.preventDefault();
  }, [dirty]));

  const dialog = blocker.state === 'blocked' && (
    <ConfirmDialog
      title="Leave without saving?"
      action="Leave without saving"
      onConfirm={() => blocker.proceed()}
      onClose={() => blocker.reset?.()}
    >
      The changes you made here will be lost.
    </ConfirmDialog>
  );
  return { dialog, allow: () => void (allowed.current = true) };
}
