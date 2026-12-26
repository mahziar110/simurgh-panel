import { useSearchParams } from 'react-router-dom';
import type { Permission } from '../../api/types';
import { usePermissions, useRolePermissions, useRoles } from '../../app/queries';
import { useSession } from '../../app/session';
import { count } from '../../lib/format';
import { ButtonLink } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { LoadError, Loading, PageHeader } from '../../ui/layout';
import { CompareRoles } from './CompareRoles';
import { RoleEditor } from './RoleEditor';

export function RolesPage() {
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const roles = useRoles();
  const details = useRolePermissions((roles.data ?? []).map((role) => role.id));
  const catalogue = usePermissions(can('PERMISSION_READ'));

  const comparing = params.get('view') === 'compare';
  const creating = !comparing && params.get('role') === 'new' && can('ROLE_CREATE');
  const list = roles.data ?? [];
  const selected = creating
    ? undefined
    : list.find((role) => role.id === params.get('role')) ?? list.find((role) => !role.isSystem) ?? list[0];

  const error = roles.error ?? details.error ?? catalogue.error;
  const ready = roles.data && !details.loading && (!can('PERMISSION_READ') || catalogue.data);
  // Without access to the permission list, use every permission that a role has. The
  // administrator role has all the system ones.
  const permissions: Permission[] = catalogue.data
    ?? [...new Map([...details.byRole.values()].flatMap((all) => all ?? []).map((p) => [p.id, p])).values()];

  return (
    <>
      <PageHeader title="Roles" about="A role is a set of permissions you give to users.">
        <div className="segments" role="group" aria-label="View">
          <button type="button" aria-pressed={!comparing} onClick={() => setParams({})}>One role</button>
          <button type="button" aria-pressed={comparing} onClick={() => setParams({ view: 'compare' })}>Compare roles</button>
        </div>
        {can('ROLE_CREATE') && <ButtonLink kind="primary" icon="plus" to="/roles?role=new">New role</ButtonLink>}
      </PageHeader>
      {error ? (
        <LoadError
          error={error}
          retry={() => {
            if (roles.error) void roles.refetch();
            if (catalogue.error) void catalogue.refetch();
            details.retry();
          }}
        />
      ) : !ready ? <Loading /> : comparing ? (
        <CompareRoles roles={list} byRole={details.byRole} permissions={permissions} />
      ) : (
        <div className="split split-start">
          <section className="card role-list" aria-label="All roles">
            {list.map((role) => (
              <button key={role.id} type="button" aria-pressed={role === selected} onClick={() => setParams({ role: role.id })}>
                <span className="role-name">
                  <span className="strong">{role.name}</span>
                  {role.isSystem && <span className="muted small tag"><Icon name="lock" size={12} />System</span>}
                </span>
                {role.description && <span className="muted small">{role.description}</span>}
                <span className="muted small">{count(details.byRole.get(role.id)?.length ?? 0, 'permission')}</span>
              </button>
            ))}
            <p className="muted small">{count(list.length, 'role')}</p>
          </section>
          <RoleEditor
            key={selected?.id ?? 'new'}
            role={selected}
            granted={(selected && details.byRole.get(selected.id)) ?? []}
            permissions={permissions}
          />
        </div>
      )}
    </>
  );
}
