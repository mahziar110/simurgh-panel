import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AccountPage } from '../pages/AccountPage';
import { DevicesPage } from '../pages/DevicesPage';
import { LoginPage } from '../pages/LoginPage';
import { PermissionsPage } from '../pages/PermissionsPage';
import { RolesPage } from '../pages/roles/RolesPage';
import { NewUserPage } from '../pages/users/NewUserPage';
import { UserPage } from '../pages/users/UserPage';
import { UsersPage } from '../pages/users/UsersPage';
import { ButtonLink } from '../ui/controls';
import { PageHeader } from '../ui/layout';
import { Toasts } from '../ui/toast';
import { queryClient } from './queries';
import { RequireSession, useSession, type PermissionCode } from './session';
import { MANAGE, Shell } from './Shell';

/** simurgh-core checks every request. This only spares people a page full of errors. */
function Needs({ permission, children }: { permission: PermissionCode; children: ReactNode }) {
  const { can } = useSession();
  if (can(permission)) return children;
  return (
    <PageHeader title="You can’t open this page" about="Your account doesn’t have permission. Ask an administrator if you need it.">
      <ButtonLink to="/account">Go to your account</ButtonLink>
    </PageHeader>
  );
}

function Home() {
  const { can } = useSession();
  const first = MANAGE.find((item) => !item.needs || can(item.needs));
  return <Navigate to={first?.to ?? '/account'} replace />;
}

function NotFound() {
  return (
    <PageHeader title="Page not found" about="The address may be wrong, or the page may have moved.">
      <ButtonLink to="/">Go to the start page</ButtonLink>
    </PageHeader>
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireSession><Shell /></RequireSession>,
    children: [
      { path: '/', element: <Home /> },
      { path: '/users', element: <Needs permission="USER_READ"><UsersPage /></Needs> },
      { path: '/users/new', element: <Needs permission="USER_CREATE"><NewUserPage /></Needs> },
      { path: '/users/:id', element: <Needs permission="USER_READ"><UserPage /></Needs> },
      { path: '/roles', element: <Needs permission="ROLE_READ"><RolesPage /></Needs> },
      { path: '/permissions', element: <Needs permission="PERMISSION_READ"><PermissionsPage /></Needs> },
      { path: '/account', element: <AccountPage /> },
      { path: '/devices', element: <DevicesPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toasts />
    </QueryClientProvider>
  );
}
