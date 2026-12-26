import type { Permission, Role } from '../../api/types';
import { customPermissions, permissionGrid, permissionLabel } from '../../lib/permissions';
import { YesNo } from '../../ui/PermissionTable';

export function CompareRoles({ roles, byRole, permissions }: {
  roles: Role[];
  byRole: Map<string, Permission[] | undefined>;
  permissions: Permission[];
}) {
  const grid = permissionGrid(permissions);
  const rows = [
    ...grid.rows.flatMap((row) =>
      row.cells.flatMap((permission, index) =>
        permission ? [{ permission, label: `${row.name}: ${grid.columns[index]?.name.toLowerCase()}` }] : [])),
    ...customPermissions(permissions).map((permission) => ({ permission, label: permissionLabel(permission) })),
  ];
  const has = new Map(roles.map((role) => [role.id, new Set(byRole.get(role.id)?.map((p) => p.id))]));

  return (
    <section className="card" aria-label="Permissions by role">
      <div className="table-scroll">
        <table className="grid-table compact">
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {roles.map((role) => <th key={role.id} scope="col">{role.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ permission, label }) => (
              <tr key={permission.id}>
                <th scope="row">
                  <span className="label-and-code">{label}<span className="mono muted">{permission.code}</span></span>
                </th>
                {roles.map((role) => (
                  <td key={role.id}><YesNo yes={has.get(role.id)?.has(permission.id) ?? false} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
