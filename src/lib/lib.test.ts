import { expect, test } from 'vitest';
import type { Permission } from '../api/types';
import { deviceName } from './format';
import { permissionGrid } from './permissions';
import { checkEmail, checkPassword, checkUsername } from './validate';

const permission = (code: string, isSystem = true): Permission => ({
  id: code, name: code, code, description: null, isSystem, createdAt: '', updatedAt: '',
});

test('lays system permissions out by resource and action', () => {
  const grid = permissionGrid(['ROLE_READ', 'USER_PASSWORD_RESET', 'USER_READ'].map((code) => permission(code)));
  expect(grid.rows.map((row) => row.name)).toEqual(['Users', 'Roles']);
  expect(grid.columns.map((column) => column.name)).toEqual(['Read', 'Reset password']);
  expect(grid.rows[1]?.cells.map((cell) => cell?.code)).toEqual(['ROLE_READ', undefined]);
});

test('gives new system permissions their own place and leaves custom ones out', () => {
  const grid = permissionGrid([permission('USER_READ'), permission('AGENT_RESTART'), permission('REPORT_EXPORT', false)]);
  expect(grid.rows.map((row) => row.name)).toEqual(['Users', 'Agent']);
  expect(grid.columns.map((column) => column.name)).toEqual(['Read', 'Restart']);
});

test('names devices', () => {
  expect(deviceName('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox on Linux');
  expect(deviceName('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0')).toBe('Edge on Windows');
  expect(deviceName('curl/8.5.0')).toBe('curl');
  expect(deviceName(null)).toBe('Unknown device');
});

test('checks fields like simurgh-core does', () => {
  expect(checkUsername('ab')).toBeDefined();
  expect(checkUsername(' sara.ahmadi ')).toBeUndefined();
  expect(checkEmail('sara')).toBeDefined();
  expect(checkPassword('12345')).toBeDefined();
  expect(checkPassword('پ'.repeat(40))).toBeDefined();
  expect(checkPassword('correct horse')).toBeUndefined();
});
