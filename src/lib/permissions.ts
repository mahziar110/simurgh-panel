import type { Permission } from '../api/types';

const RESOURCES: Record<string, { name: string; about: string }> = {
  USER: { name: 'Users', about: 'Accounts, status and passwords' },
  ROLE: { name: 'Roles', about: 'Roles, and who has them' },
  PERMISSION: { name: 'Permissions', about: 'Permissions, and which roles have them' },
};
const ACTIONS: Record<string, string> = {
  READ: 'Read',
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  ASSIGN: 'Assign',
  PASSWORD_RESET: 'Reset password',
};

export interface Grid {
  columns: { key: string; name: string }[];
  rows: { key: string; name: string; about: string; cells: (Permission | undefined)[] }[];
}

const words = (code: string) => {
  const text = code.toLowerCase().replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Lays the system permissions out as resources by actions, from their codes:
 * USER_PASSWORD_RESET is the action PASSWORD_RESET on USER. Permissions that
 * simurgh-core adds later get their own row or column without a change here.
 */
export function permissionGrid(permissions: Permission[]): Grid {
  const byCode = new Map(permissions.filter((p) => p.isSystem).map((p) => [p.code, p]));
  const parts = [...byCode.keys()].map((code) => {
    const cut = code.indexOf('_');
    return cut < 0 ? { resource: code, action: '' } : { resource: code.slice(0, cut), action: code.slice(cut + 1) };
  });
  const ordered = (known: Record<string, unknown>, found: string[]) => {
    const present = new Set(found);
    const first = Object.keys(known).filter((key) => present.has(key));
    return [...first, ...[...present].filter((key) => !(key in known)).sort()];
  };
  const actions = ordered(ACTIONS, parts.map((part) => part.action));

  return {
    columns: actions.map((key) => ({ key, name: ACTIONS[key] ?? (key ? words(key) : 'Use') })),
    rows: ordered(RESOURCES, parts.map((part) => part.resource)).map((key) => ({
      key,
      name: RESOURCES[key]?.name ?? words(key),
      about: RESOURCES[key]?.about ?? '',
      cells: actions.map((action) => byCode.get(action ? `${key}_${action}` : key)),
    })),
  };
}

export const customPermissions = (permissions: Permission[]) => permissions.filter((p) => !p.isSystem);

/** The label for a permission: what it does if that was written down, else its name. */
export const permissionLabel = (permission: Permission) => permission.description || words(permission.name);
