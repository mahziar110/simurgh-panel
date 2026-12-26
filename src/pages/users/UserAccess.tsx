import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText } from '../../api/errors';
import { users } from '../../api/identity';
import type { Role, User } from '../../api/types';
import { keys, usePermissions, useRolePermissions, useRoles, useUserRoles } from '../../app/queries';
import { useSession } from '../../app/session';
import { count, displayName } from '../../lib/format';
import { customPermissions, permissionLabel } from '../../lib/permissions';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Button } from '../../ui/controls';
import { Card, LoadError, Loading } from '../../ui/layout';
import { PermissionTable, YesNo } from '../../ui/PermissionTable';
import { toast } from '../../ui/toast';

/** The user's roles, and what those roles add up to. */
export function UserAccess({ user }: { user: User }) {
  const { user: me, can } = useSession();
  const queryClient = useQueryClient();
  const assigned = useUserRoles(user.id);
  const all = useRoles(can('ROLE_READ'));
  const [pick, setPick] = useState('');
  const [removing, setRemoving] = useState<Role | null>(null);

  const change = useMutation({
    mutationFn: ({ role, add }: { role: Role; add: boolean }) =>
      add ? users.addRole(user.id, role.id) : users.removeRole(user.id, role.id),
    onSuccess: (_, { role, add }) => {
      toast(add ? `${displayName(user)} now has the ${role.name} role.` : `${role.name} was removed from ${displayName(user)}.`);
      if (user.id === me.id) void queryClient.invalidateQueries({ queryKey: keys.me });
      return queryClient.invalidateQueries({ queryKey: keys.userRoles(user.id) });
    },
    // The other change may have been made by someone else, so show what is true now.
    onError: () => queryClient.invalidateQueries({ queryKey: keys.userRoles(user.id) }),
  });

  if (assigned.error) {
    return <Card title="Roles"><LoadError error={assigned.error} retry={() => void assigned.refetch()} /></Card>;
  }
  if (!assigned.data) return <Card title="Roles"><Loading /></Card>;

  const mine = assigned.data.toSorted((a, b) => a.name.localeCompare(b.name));
  const free = (all.data ?? []).filter((role) => !mine.some((other) => other.id === role.id));
  const picked = free.find((role) => role.id === pick) ?? free[0];

  return (
    <>
      <Card
        title="Roles"
        about="Adding or removing a role takes effect straight away."
        flush
        action={can('ROLE_ASSIGN') && picked && (
          <div className="actions">
            <select aria-label="Role to add" value={picked.id} onChange={(event) => setPick(event.target.value)}>
              {free.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select>
            <Button
              icon="plus"
              busy={change.isPending}
              onClick={() => change.mutate({ role: picked, add: true }, {
                onError: (error) => toast(errorText(error), { failed: true }),
              })}
            >
              Add role
            </Button>
          </div>
        )}
      >
        {mine.length === 0 ? <p className="state muted">No roles yet. Add one to give this person access.</p> : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Role</th>
                  <th scope="col">Description</th>
                  {can('ROLE_ASSIGN') && <th scope="col" className="narrow">Action</th>}
                </tr>
              </thead>
              <tbody>
                {mine.map((role) => (
                  <tr key={role.id}>
                    <th scope="row" className="strong">{role.name}</th>
                    <td>{role.description}</td>
                    {can('ROLE_ASSIGN') && (
                      <td><button type="button" className="text-button" onClick={() => setRemoving(role)}>Remove</button></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {can('ROLE_READ') && <CombinedAccess assigned={mine} all={all.data ?? []} />}
      {removing && (
        <ConfirmDialog
          title={`Remove the ${removing.name} role?`}
          action="Remove role"
          onConfirm={() => change.mutateAsync({ role: removing, add: false })}
          onClose={() => setRemoving(null)}
        >
          {user.id === me.id
            ? 'You will lose what this role lets you do straight away.'
            : `${displayName(user)} will lose what this role lets them do straight away.`}
        </ConfirmDialog>
      )}
    </>
  );
}

function CombinedAccess({ assigned, all }: { assigned: Role[]; all: Role[] }) {
  const { can } = useSession();
  const catalogue = usePermissions(can('PERMISSION_READ'));
  // Without access to the permission list, the system role shows which permissions exist.
  const system = can('PERMISSION_READ') ? [] : all.filter((role) => role.isSystem);
  const ids = [...new Set([...assigned, ...system].map((role) => role.id))];
  const details = useRolePermissions(ids);

  const title = 'What this person can do';
  const error = details.error ?? catalogue.error;
  if (error) {
    const retry = () => {
      details.retry();
      if (catalogue.error) void catalogue.refetch();
    };
    return <Card title={title}><LoadError error={error} retry={retry} /></Card>;
  }
  if (details.loading || (can('PERMISSION_READ') && !catalogue.data)) return <Card title={title}><Loading /></Card>;

  const granted = assigned.flatMap((role) => details.byRole.get(role.id) ?? []);
  const has = new Set(granted.map((permission) => permission.id));
  const known = new Map(
    [...(catalogue.data ?? []), ...ids.flatMap((id) => details.byRole.get(id) ?? [])].map((p) => [p.id, p]),
  );
  const custom = customPermissions([...known.values()]).filter((permission) => has.has(permission.id));
  return (
    <Card
      title={title}
      about="The combined result of all their roles."
      action={<span className="muted">{count(has.size, 'permission')}</span>}
      flush
    >
      <PermissionTable permissions={[...known.values()]} cell={(permission) => <YesNo yes={has.has(permission.id)} />} />
      {custom.length > 0 && (
        <p className="card-note"><span className="strong">Custom permissions:</span> {custom.map(permissionLabel).join(', ')}</p>
      )}
    </Card>
  );
}
