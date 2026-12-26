import { request } from './client';
import type {
  CurrentUser, NamedInput, NewUser, Page, Permission, Role, Session, User, UserChanges,
} from './types';

const id = encodeURIComponent;

/** Reads every page of a list. Used for roles and permissions, which are short lists. */
async function all<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 0; ; page++) {
    const result = await request<Page<T>>('GET', `${path}?page=${page}&size=200&sort=name`);
    items.push(...result.content);
    if (page + 1 >= result.totalPages) return items;
  }
}

export interface UserQuery {
  page: number;
  size: number;
  sort: string;
  descending: boolean;
}

export const auth = {
  me: () => request<CurrentUser>('GET', '/auth/me'),
  logout: () => request<void>('POST', '/auth/logout'),
  logoutAll: () => request<void>('POST', '/auth/logout-all'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('POST', '/auth/change-password', { currentPassword, newPassword }),
  sessions: () => request<Session[]>('GET', '/auth/sessions'),
  revokeSession: (session: string) => request<void>('DELETE', `/auth/sessions/${id(session)}`),
};

export const users = {
  list: ({ page, size, sort, descending }: UserQuery) =>
    request<Page<User>>(
      'GET',
      // The second sort keeps the order steady when many rows share a value.
      `/users?page=${page}&size=${size}&sort=${sort},${descending ? 'desc' : 'asc'}&sort=id`,
    ),
  get: (user: string) => request<User>('GET', `/users/${id(user)}`),
  findByUsername: (username: string) => request<User>('GET', `/users/username/${id(username)}`),
  create: (input: NewUser) => request<User>('POST', '/users', input),
  update: (user: string, changes: UserChanges) => request<User>('PATCH', `/users/${id(user)}`, changes),
  remove: (user: string) => request<void>('DELETE', `/users/${id(user)}`),
  activate: (user: string) => request<User>('POST', `/users/${id(user)}/activate`),
  disable: (user: string) => request<User>('POST', `/users/${id(user)}/disable`),
  lock: (user: string) => request<User>('POST', `/users/${id(user)}/lock`),
  unlock: (user: string) => request<User>('POST', `/users/${id(user)}/unlock`),
  resetPassword: (user: string, newPassword: string) =>
    request<void>('PUT', `/users/${id(user)}/password`, { newPassword }),
  roles: (user: string) => request<Role[]>('GET', `/users/${id(user)}/roles`),
  addRole: (user: string, role: string) => request<void>('POST', `/users/${id(user)}/roles/${id(role)}`),
  removeRole: (user: string, role: string) => request<void>('DELETE', `/users/${id(user)}/roles/${id(role)}`),
};

export const roles = {
  all: () => all<Role>('/roles'),
  create: (input: NamedInput) => request<Role>('POST', '/roles', input),
  update: (role: string, input: NamedInput) => request<Role>('PUT', `/roles/${id(role)}`, input),
  remove: (role: string) => request<void>('DELETE', `/roles/${id(role)}`),
  permissions: (role: string) => request<Permission[]>('GET', `/roles/${id(role)}/permissions`),
  addPermission: (role: string, permission: string) =>
    request<void>('POST', `/roles/${id(role)}/permissions/${id(permission)}`),
  removePermission: (role: string, permission: string) =>
    request<void>('DELETE', `/roles/${id(role)}/permissions/${id(permission)}`),
};

export const permissions = {
  all: () => all<Permission>('/permissions'),
  create: (input: NamedInput) => request<Permission>('POST', '/permissions', input),
  update: (permission: string, input: NamedInput) =>
    request<Permission>('PUT', `/permissions/${id(permission)}`, input),
  remove: (permission: string) => request<void>('DELETE', `/permissions/${id(permission)}`),
};
