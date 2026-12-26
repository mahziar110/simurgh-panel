import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { auth } from '../api/identity';
import { clearTokens } from '../api/tokens';
import { displayName } from '../lib/format';
import { useNextTheme } from '../theme/theme';
import { Button } from '../ui/controls';
import { Icon, type IconName } from '../ui/Icon';
import { Avatar } from '../ui/layout';
import { Breadcrumb } from './Breadcrumb';
import { useSession, type PermissionCode } from './session';

interface Item {
  to: string;
  name: string;
  icon: IconName;
  needs?: PermissionCode;
}

export const MANAGE: Item[] = [
  { to: '/users', name: 'Users', icon: 'users', needs: 'USER_READ' },
  { to: '/roles', name: 'Roles', icon: 'roles', needs: 'ROLE_READ' },
  { to: '/permissions', name: 'Permissions', icon: 'key', needs: 'PERMISSION_READ' },
];
const ACCOUNT: Item[] = [
  { to: '/account', name: 'Profile and password', icon: 'person' },
  { to: '/devices', name: 'Signed-in devices', icon: 'device' },
];

function NavGroup({ name, items }: { name: string; items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <div className="nav-group">
      <span className="muted small">{name}</span>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to}>
          <Icon name={item.icon} size={18} />
          {item.name}
        </NavLink>
      ))}
    </div>
  );
}

export function ThemeButton() {
  const next = useNextTheme();
  return <Button icon="theme" onClick={next.apply}>{next.name} theme</Button>;
}

async function signOut() {
  // The person must end up signed out here even if the server can't be told.
  await auth.logout().catch(() => undefined);
  clearTokens('signed-out');
}

export function Shell() {
  const { user, can } = useSession();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);

  const manage = MANAGE.filter((item) => !item.needs || can(item.needs));
  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="sidebar">
        <div className="sidebar-top">
          <Link to="/" className="brand">
            <img src="/simurgh.png" alt="" />
            Simurgh
          </Link>
          <button
            type="button"
            className="icon-button menu-button"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
          </button>
        </div>
        <nav aria-label="Main" className={menuOpen ? 'open' : undefined}>
          <NavGroup name="Access management" items={manage} />
          <NavGroup name="My account" items={ACCOUNT} />
        </nav>
      </div>
      <div className="content">
        <header className="topbar">
          <Breadcrumb />
          <ThemeButton />
          <Link to="/account" className="who">
            <Avatar user={user} />
            <span>
              <span className="strong">{displayName(user)}</span>
              {displayName(user) !== user.username && <span className="muted small">{user.username}</span>}
            </span>
          </Link>
          <Button
            kind="link"
            busy={leaving}
            onClick={() => {
              setLeaving(true);
              void signOut();
            }}
          >
            Sign out
          </Button>
        </header>
        <main id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
