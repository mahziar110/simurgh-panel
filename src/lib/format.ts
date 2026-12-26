import type { User } from '../api/types';

const pad = (value: number) => String(value).padStart(2, '0');

/** Local time as 2026-12-24 09:12, which sorts and lines up in tables. */
export function dateTime(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function displayName(user: User): string {
  return [user.firstname, user.lastname].filter(Boolean).join(' ') || user.username;
}

export function initials(user: User): string {
  const words = [user.firstname, user.lastname].filter((word): word is string => Boolean(word));
  const letters = words.length ? words.map((word) => [...word][0]).join('') : user.username.slice(0, 2);
  return letters.toUpperCase();
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A readable device name such as "Firefox on Linux". */
export function deviceName(userAgent: string | null): string {
  if (!userAgent) return 'Unknown device';
  const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(userAgent))?.[1];
  // Order matters: Edge and Opera also say Chrome, and Chrome also says Safari.
  const browser = find([
    [/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS|Chromium/, 'Chrome'], [/Safari/, 'Safari'],
  ]);
  const system = find([
    [/Android/, 'Android'], [/iPhone/, 'iPhone'], [/iPad/, 'iPad'],
    [/Windows/, 'Windows'], [/Mac OS X/, 'Mac'], [/Linux/, 'Linux'],
  ]);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? userAgent.split(/[\s/]/)[0] ?? 'Unknown device';
}
