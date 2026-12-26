import { clearShared } from './sharedTokens';
import type { TokenResponse } from './types';

/**
 * The signed-in session. It is kept in localStorage so that it survives a reload
 * and every tab uses the same tokens: simurgh-core ends a session when a refresh
 * token is used twice, so two tabs must never hold their own copies.
 */
export interface Tokens {
  /** Set at sign-in and kept through refreshes, so tabs can tell sessions apart. */
  session: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export type EndReason = 'signed-out' | 'expired';

const KEY = 'simurgh.tokens';
const listeners = new Set<() => void>();
let endReason: EndReason | null = null;

export function readTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Tokens | null;
  } catch {
    return null;
  }
}

export const toTokens = (response: TokenResponse, session: string): Tokens => ({
  session,
  accessToken: response.accessToken,
  refreshToken: response.refreshToken,
  expiresAt: Date.now() + response.expiresInSeconds * 1000,
});

export function saveTokens(tokens: Tokens) {
  localStorage.setItem(KEY, JSON.stringify(tokens));
  notify();
}

export function clearTokens(reason: EndReason) {
  endReason = reason;
  void clearShared();
  localStorage.removeItem(KEY);
  notify();
}

/** Why the last session in this tab ended. */
export const getEndReason = () => endReason;

export const getSessionKey = () => readTokens()?.session ?? null;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function notify() {
  listeners.forEach((listener) => listener());
}

window.addEventListener('storage', (event) => {
  // A null key means that another tab cleared everything.
  if (event.key === KEY || event.key === null) notify();
});
