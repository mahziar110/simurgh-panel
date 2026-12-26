import { ApiError } from './errors';
import { readShared, writeShared } from './sharedTokens';
import { clearTokens, readTokens, saveTokens, toTokens, type Tokens } from './tokens';
import type { TokenResponse } from './types';

const BASE = '/api/v1';
/** Refresh a little early, so a request does not expire on its way. */
const EARLY_MS = 10_000;

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function send<T>(method: Method, path: string, body?: unknown, accessToken?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response: Response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'UNREACHABLE', '');
  }

  const text = await response.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }

  if (!response.ok) {
    const error = json as { code?: string; message?: string } | undefined;
    // A server error without our error body comes from a proxy in front of simurgh-core.
    const fallback = response.status >= 500 ? 'UNREACHABLE' : 'UNKNOWN';
    throw new ApiError(response.status, error?.code ?? fallback, error?.message ?? '');
  }

  // Most endpoints wrap the result as { success, message, data }. A few return it bare.
  if (json && typeof json === 'object' && 'success' in json && 'data' in json) return json.data as T;
  return json as T;
}

export async function login(username: string, password: string) {
  const response = await send<TokenResponse>('POST', '/auth/login', { username, password });
  // Not crypto.randomUUID, which browsers only offer over https.
  const tokens = toTokens(response, `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  await writeShared(tokens);
  saveTokens(tokens);
}

let refreshing: Promise<Tokens> | null = null;

/** Lets one tab refresh at a time. Browsers only offer locks over https and on localhost. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('simurgh.refresh', work) : work();
}

function refresh(stale: Tokens): Promise<Tokens> {
  refreshing ??= exclusively(async () => {
    const local = readTokens();
    if (!local) throw new ApiError(401, 'UNAUTHORIZED', '');
    const shared = await readShared();
    const current = shared?.session === local.session ? shared : local;
    if (current.accessToken !== stale.accessToken) return current;

    let response: TokenResponse;
    try {
      response = await send<TokenResponse>('POST', '/auth/refresh', { refreshToken: current.refreshToken });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clearTokens('expired');
      throw error;
    }
    const next = toTokens(response, current.session);
    await writeShared(next);
    // The person may have signed out while this was on its way.
    if (readTokens()?.session !== current.session) throw new ApiError(401, 'UNAUTHORIZED', '');
    saveTokens(next);
    return next;
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Calls simurgh-core as the signed-in user, refreshing the access token when needed. */
export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let tokens = readTokens();
  if (!tokens) throw new ApiError(401, 'UNAUTHORIZED', '');
  if (tokens.expiresAt - EARLY_MS < Date.now()) tokens = await refresh(tokens);

  try {
    return await send<T>(method, path, body, tokens.accessToken);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    tokens = await refresh(tokens);
    return send<T>(method, path, body, tokens.accessToken);
  }
}
