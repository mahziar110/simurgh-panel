import { beforeEach, expect, test, vi } from 'vitest';
import { login, request } from './client';
import { fieldErrors, ApiError } from './errors';
import { clearTokens, getEndReason, readTokens } from './tokens';

/** A stand-in for simurgh-core: refresh tokens work once, and using one twice ends the session. */
function fakeServer() {
  const state = { access: 'a1', refresh: 'r1', refreshes: 0, ended: false };
  const reply = (status: number, body?: unknown) =>
    new Response(body === undefined ? null : JSON.stringify(body), { status });
  const tokens = () =>
    reply(200, { success: true, message: '', data: { accessToken: state.access, refreshToken: state.refresh, expiresInSeconds: 900 } });

  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    await Promise.resolve();
    if (url.endsWith('/auth/login')) return tokens();
    if (url.endsWith('/auth/refresh')) {
      const { refreshToken } = JSON.parse(init.body as string) as { refreshToken: string };
      if (refreshToken !== state.refresh) state.ended = true;
      if (state.ended) return reply(401, { code: 'INVALID_REFRESH_TOKEN', message: 'no' });
      state.refreshes++;
      state.access = `a${state.refreshes + 1}`;
      state.refresh = `r${state.refreshes + 1}`;
      return tokens();
    }
    const authorization = (init.headers as Record<string, string>).Authorization;
    if (state.ended || authorization !== `Bearer ${state.access}`) return reply(401, { code: 'UNAUTHORIZED', message: 'no' });
    return url.endsWith('/bare') ? reply(200, ['x']) : reply(200, { success: true, message: '', data: 'ok' });
  }));
  return state;
}

beforeEach(() => localStorage.clear());

test('unwraps wrapped results and passes bare ones through', async () => {
  fakeServer();
  await login('admin', 'secret');
  expect(await request('GET', '/wrapped')).toBe('ok');
  expect(await request('GET', '/bare')).toEqual(['x']);
});

test('refreshes once for many requests that fail together', async () => {
  const server = fakeServer();
  await login('admin', 'secret');
  server.access = 'expired-on-server';
  const results = await Promise.all([1, 2, 3, 4].map(() => request('GET', '/wrapped')));
  expect(results).toEqual(['ok', 'ok', 'ok', 'ok']);
  expect(server.refreshes).toBe(1);
  expect(readTokens()?.refreshToken).toBe('r2');
});

test('uses tokens that another tab already refreshed', async () => {
  const server = fakeServer();
  await login('admin', 'secret');
  const pending = request('GET', '/wrapped');
  // The other tab refreshes while our request is on its way with the old token.
  Object.assign(server, { access: 'a9', refresh: 'r9' });
  localStorage.setItem('simurgh.tokens', JSON.stringify({ ...readTokens(), accessToken: 'a9', refreshToken: 'r9' }));
  expect(await pending).toBe('ok');
  expect(server.refreshes).toBe(0);
});

test('signs out when the session has ended, but not when the server is down', async () => {
  const server = fakeServer();
  await login('admin', 'secret');
  const working = globalThis.fetch;
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
  await expect(request('GET', '/wrapped')).rejects.toMatchObject({ code: 'UNREACHABLE' });
  expect(readTokens()).not.toBeNull();

  vi.stubGlobal('fetch', working);
  server.ended = true;
  await expect(request('GET', '/wrapped')).rejects.toMatchObject({ status: 401 });
  expect(readTokens()).toBeNull();
  expect(getEndReason()).toBe('expired');
});

test('does not sign back in when the person signs out during a refresh', async () => {
  const server = fakeServer();
  await login('admin', 'secret');
  server.access = 'expired-on-server';
  const pending = request('GET', '/wrapped');
  while (server.refreshes === 0) await Promise.resolve();
  clearTokens('signed-out');
  await expect(pending).rejects.toBeInstanceOf(ApiError);
  expect(readTokens()).toBeNull();
});

test('splits validation messages by field', () => {
  const error = new ApiError(400, 'VALIDATION_ERROR', 'password: size must be between 6 and 72, email: must be a well-formed email address');
  expect(fieldErrors(error)).toEqual({
    password: 'Size must be between 6 and 72.',
    email: 'Must be a well-formed email address.',
  });
});
