import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { clearTokens, getEndReason, getSessionKey, subscribe } from '../api/tokens';
import type { User } from '../api/types';
import { LoadError, Loading } from '../ui/layout';
import { queryClient, useMe } from './queries';

export type PermissionCode =
  | `USER_${'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'PASSWORD_RESET'}`
  | `ROLE_${'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'ASSIGN'}`
  | `PERMISSION_${'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'ASSIGN'}`;

interface Session {
  user: User;
  can: (permission: PermissionCode) => boolean;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs RequireSession above it');
  return session;
}

// Whatever ends or replaces the session, in this tab or another, nothing loaded for it may stay.
let lastSession = getSessionKey();
subscribe(() => {
  const session = getSessionKey();
  if (session === lastSession) return;
  lastSession = session;
  queryClient.clear();
});

export const useSignedIn = () => useSyncExternalStore(subscribe, getSessionKey) !== null;

/** Call after a change that made simurgh-core end the current user's sessions. */
export const endOwnSession = () => clearTokens('signed-out');

export function RequireSession({ children }: { children: ReactNode }) {
  const signedIn = useSignedIn();
  const location = useLocation();
  if (!signedIn) {
    // After signing out on purpose, the next person should not land on this page.
    const from = getEndReason() === 'signed-out' ? undefined : location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <LoadSession>{children}</LoadSession>;
}

function LoadSession({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.data) {
    const codes = new Set(me.data.permissions);
    return (
      <SessionContext value={{ user: me.data.user, can: (permission) => codes.has(permission) }}>
        {children}
      </SessionContext>
    );
  }
  if (me.error) return <LoadError error={me.error} retry={() => void me.refetch()} />;
  return <Loading />;
}
