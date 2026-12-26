import type { ReactNode } from 'react';
import type { Permission } from '../api/types';
import { permissionGrid } from '../lib/permissions';

/** Resources by actions. `cell` draws what a permission looks like in the grid. */
export function PermissionTable({ permissions, cell }: {
  permissions: Permission[];
  cell: (permission: Permission, label: string) => ReactNode;
}) {
  const { columns, rows } = permissionGrid(permissions);
  return (
    <div className="table-scroll">
      <table className="grid-table">
        <thead>
          <tr>
            <th scope="col">Resource</th>
            {columns.map((column) => <th key={column.key} scope="col">{column.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">
                <span className="strong">{row.name}</span>
                <span className="muted small">{row.about}</span>
              </th>
              {row.cells.map((permission, index) => (
                <td key={columns[index]?.key}>
                  {permission
                    ? cell(permission, `${row.name}: ${columns[index]?.name}`)
                    : <span className="muted"><span aria-hidden="true">–</span><span className="hidden">Not available</span></span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const YesNo = ({ yes }: { yes: boolean }) => <span className={yes ? 'yes' : 'muted'}>{yes ? 'Yes' : 'No'}</span>;
