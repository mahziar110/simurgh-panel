import { useSyncExternalStore } from 'react';
import { Icon } from './Icon';

interface Toast {
  id: number;
  text: string;
  failed: boolean;
}

const VISIBLE_MS = 5000;
const MOST_AT_ONCE = 3;
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function update(next: Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

const dismiss = (id: number) => update(toasts.filter((toast) => toast.id !== id));

/** Confirms a change. A failure stays until the person closes it. */
export function toast(text: string, { failed = false } = {}) {
  const id = nextId++;
  update([...toasts, { id, text, failed }].slice(-MOST_AT_ONCE));
  if (!failed) setTimeout(() => dismiss(id), VISIBLE_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function Toasts() {
  const items = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div className="toasts" role="status">
      {items.map((item) => (
        <div key={item.id} className={item.failed ? 'toast toast-failed' : 'toast'}>
          <Icon name={item.failed ? 'warning' : 'check'} />
          <span>{item.text}</span>
          <button type="button" className="icon-button" aria-label="Dismiss" onClick={() => dismiss(item.id)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
    </div>
  );
}
