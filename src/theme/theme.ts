import { useSyncExternalStore } from 'react';

/** Every id here needs a matching block in themes.css. */
export const THEMES = [
  { id: 'light', name: 'Light' },
  { id: 'dark', name: 'Dark' },
] as const;

type ThemeId = (typeof THEMES)[number]['id'];

const KEY = 'simurgh.theme';
const listeners = new Set<() => void>();

function initial(): ThemeId {
  const saved = localStorage.getItem(KEY);
  const known = THEMES.find((theme) => theme.id === saved);
  if (known) return known.id;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

let current = initial();
document.documentElement.dataset.theme = current;

function setTheme(id: ThemeId) {
  current = id;
  localStorage.setItem(KEY, id);
  document.documentElement.dataset.theme = id;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The theme that the switch goes to next, and the function that switches. */
export function useNextTheme() {
  const id = useSyncExternalStore(subscribe, () => current);
  const index = THEMES.findIndex((theme) => theme.id === id);
  const next = THEMES[(index + 1) % THEMES.length] ?? THEMES[0];
  return { name: next.name, apply: () => setTheme(next.id) };
}
