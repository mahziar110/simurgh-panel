import {
  keepPreviousData, MutationCache, QueryCache, QueryClient, useQueries, useQuery,
} from '@tanstack/react-query';
import { ApiError } from '../api/errors';
import { auth, permissions, roles, users, type UserQuery } from '../api/identity';

export const keys = {
  me: ['me'],
  sessions: ['sessions'],
  users: ['users'],
  userList: (query: UserQuery) => ['users', 'list', query],
  userSearch: (username: string) => ['users', 'search', username],
  user: (id: string) => ['users', 'one', id],
  userRoles: (id: string) => ['users', 'one', id, 'roles'],
  roles: ['roles'],
  roleList: ['roles', 'list'],
  rolePermissions: (id: string) => ['roles', 'one', id, 'permissions'],
  permissions: ['permissions'],
};

/** Permissions can change while someone is signed in, so a refusal means that ours are out of date. */
function onError(error: unknown) {
  if (error instanceof ApiError && error.code === 'ACCESS_DENIED') {
    void queryClient.invalidateQueries({ queryKey: keys.me });
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // Only a server that didn't answer is worth asking again.
      retry: (failures, error) => failures < 1 && error instanceof ApiError && error.code === 'UNREACHABLE',
    },
  },
});

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: auth.me });

export const useSessions = () => useQuery({ queryKey: keys.sessions, queryFn: auth.sessions });

export const useUserList = (query: UserQuery, enabled: boolean) =>
  useQuery({
    queryKey: keys.userList(query),
    queryFn: () => users.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useUserSearch = (username: string) =>
  useQuery({
    queryKey: keys.userSearch(username),
    queryFn: () => users.findByUsername(username),
    enabled: username !== '',
  });

export const useUser = (id: string, enabled = true) =>
  useQuery({ queryKey: keys.user(id), queryFn: () => users.get(id), enabled });

export const useUserRoles = (id: string) =>
  useQuery({ queryKey: keys.userRoles(id), queryFn: () => users.roles(id) });

export const useRoles = (enabled = true) =>
  useQuery({ queryKey: keys.roleList, queryFn: roles.all, enabled });

export const usePermissions = (enabled = true) =>
  useQuery({ queryKey: keys.permissions, queryFn: permissions.all, enabled });

/** The permissions of several roles. The API gives them one role at a time. */
export function useRolePermissions(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: keys.rolePermissions(id),
      queryFn: () => roles.permissions(id),
    })),
    combine: (results) => ({
      byRole: new Map(ids.map((id, index) => [id, results[index]?.data])),
      loading: results.some((result) => result.isPending),
      error: results.find((result) => result.error)?.error ?? null,
      retry: () => results.forEach((result) => result.error && void result.refetch()),
    }),
  });
}
