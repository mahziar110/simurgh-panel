import type { ReactNode } from 'react';
import { errorText } from '../api/errors';
import type { User, UserStatus } from '../api/types';
import { initials } from '../lib/format';
import { Button } from './controls';
import { Icon, type IconName } from './Icon';
import { useTitle } from './useTitle';

export function PageHeader({ title, about, children }: { title: string; about?: string; children?: ReactNode }) {
  useTitle(title);
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {about && <p className="muted">{about}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Card({ title, about, action, flush, children }: {
  title: string;
  about?: string;
  action?: ReactNode;
  /** For tables, which reach the card's edges. */
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>{title}</h2>
          {about && <p className="muted small">{about}</p>}
        </div>
        {action}
      </div>
      {flush ? children : <div className="card-body">{children}</div>}
    </section>
  );
}

export function Avatar({ user, large }: { user: User; large?: boolean }) {
  return (
    <span className={large ? 'avatar avatar-large' : 'avatar'} aria-hidden="true">
      {initials(user)}
    </span>
  );
}

const STATUS: Record<UserStatus, { name: string; icon: IconName; filled?: boolean }> = {
  ACTIVE: { name: 'Active', icon: 'ring', filled: true },
  PENDING: { name: 'Pending', icon: 'ring' },
  LOCKED: { name: 'Locked', icon: 'lock' },
  DISABLED: { name: 'Disabled', icon: 'slash' },
};

export function StatusBadge({ status }: { status: UserStatus }) {
  const { name, icon, filled } = STATUS[status];
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      <Icon name={icon} size={12} filled={filled} />
      {name}
    </span>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <Icon name="warning" size={18} />
      <span>{children}</span>
    </div>
  );
}

export function Notice({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <div className="notice">
      <Icon name={icon} />
      <span>{children}</span>
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p className="state muted" role="status">
      {label}…
    </p>
  );
}

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="state">
      <Alert>{errorText(error)}</Alert>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}

/** A short set of labelled facts. */
export function Facts({ items, stacked }: { items: [string, ReactNode][]; stacked?: boolean }) {
  return (
    <dl className={stacked ? 'facts facts-stacked' : 'facts'}>
      {items.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
