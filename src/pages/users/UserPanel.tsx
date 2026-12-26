import type { User, UserStatus } from '../../api/types';
import { useRolePermissions, useUserRoles } from '../../app/queries';
import { useSession } from '../../app/session';
import { count, dateTime, displayName } from '../../lib/format';
import { ButtonLink } from '../../ui/controls';
import { Avatar, Facts, LoadError, Loading, StatusBadge } from '../../ui/layout';
import { StatusActions } from './StatusActions';

const HELP: Record<UserStatus, string> = {
  ACTIVE: 'Locking or disabling signs this person out everywhere at once.',
  PENDING: 'New accounts can’t sign in until they are activated.',
  LOCKED: 'This person can’t sign in until the account is unlocked.',
  DISABLED: 'This person can’t sign in until the account is activated again.',
};

/** The selected user, beside the table. */
export function UserPanel({ user }: { user: User }) {
  const { can } = useSession();
  return (
    <aside className="card user-panel" aria-label="Selected user">
      <div className="user-panel-top">
        <Avatar user={user} large />
        <div>
          <h2>{displayName(user)}</h2>
          <StatusBadge status={user.status} />
        </div>
      </div>
      <Facts
        items={[
          ['Username', user.username],
          ['Email', user.email ?? 'Not set'],
          ['Created', dateTime(user.createdAt)],
          ['Last changed', dateTime(user.updatedAt)],
        ]}
      />
      <div className="user-panel-roles">
        <h3>Roles</h3>
        <PanelRoles userId={user.id} />
      </div>
      <div className="user-panel-actions">
        <ButtonLink kind="primary" to={`/users/${user.id}`}>Open user</ButtonLink>
        <div className="button-pair"><StatusActions user={user} /></div>
        {(can('USER_UPDATE') || user.status !== 'ACTIVE') && <p className="muted small">{HELP[user.status]}</p>}
      </div>
    </aside>
  );
}

function PanelRoles({ userId }: { userId: string }) {
  const { can } = useSession();
  const roles = useUserRoles(userId);
  const details = useRolePermissions(can('ROLE_READ') ? (roles.data ?? []).map((role) => role.id) : []);

  if (roles.error) return <LoadError error={roles.error} retry={() => void roles.refetch()} />;
  if (!roles.data) return <Loading />;
  if (roles.data.length === 0) return <p className="muted">No roles, so this person has no access yet.</p>;
  return (
    <ul className="plain-list">
      {roles.data.map((role) => {
        const permissions = details.byRole.get(role.id);
        return (
          <li key={role.id}>
            <span>{role.name}</span>
            {permissions && <span className="muted">{count(permissions.length, 'permission')}</span>}
          </li>
        );
      })}
    </ul>
  );
}
