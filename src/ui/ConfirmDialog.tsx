import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { errorText } from '../api/errors';
import { Button } from './controls';
import { Alert } from './layout';

/** Asks before a step with consequences. Stays open and says why if the step fails. */
export function ConfirmDialog({ title, action, danger, errors, onConfirm, onClose, children }: {
  title: string;
  action: string;
  danger?: boolean;
  /** Better wording for error codes that mean something specific here. */
  errors?: Record<string, string>;
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id={heading}>{title}</h2>
      <p>{children}</p>
      {error !== null && <Alert>{errorText(error, errors)}</Alert>}
      <div className="dialog-actions">
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button kind={danger ? 'danger-solid' : 'primary'} onClick={confirm} busy={busy}>{action}</Button>
      </div>
    </dialog>
  );
}
