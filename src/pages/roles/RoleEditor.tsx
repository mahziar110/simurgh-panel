import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, errorText, fieldErrors } from '../../api/errors';
import { roles } from '../../api/identity';
import type { NamedInput, Permission, Role } from '../../api/types';
import { keys } from '../../app/queries';
import { useSession } from '../../app/session';
import { count } from '../../lib/format';
import { customPermissions, permissionLabel } from '../../lib/permissions';
import { checkNamed, focusFirstError } from '../../lib/validate';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Button, Field } from '../../ui/controls';
import { Alert, Card, Notice } from '../../ui/layout';
import { PermissionTable } from '../../ui/PermissionTable';
import { toast } from '../../ui/toast';
import { useUnsavedGuard } from '../../ui/useUnsavedGuard';

const FIELDS = ['name', 'code', 'description'] as const;

/** Someone else may have made the same change already, which is the result we want. */
async function ignoring(code: string, work: Promise<void>) {
  try {
    await work;
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== code) throw error;
  }
}

/** Edits a role, or creates one when `role` is undefined. */
export function RoleEditor({ role, granted, permissions }: {
  role: Role | undefined;
  granted: Permission[];
  permissions: Permission[];
}) {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Partial<NamedInput>>({});
  /** Permissions the person ticked or cleared, by id. */
  const [wanted, setWanted] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const system = role?.isSystem ?? false;
  const canEdit = !system && (role ? can('ROLE_UPDATE') : can('ROLE_CREATE'));
  const canAssign = !system && can('PERMISSION_ASSIGN');

  const saved = (field: keyof NamedInput) => role?.[field] ?? '';
  const values: NamedInput = {
    name: edits.name ?? saved('name'),
    code: edits.code ?? saved('code'),
    description: edits.description ?? saved('description'),
  };
  const has = new Set(granted.map((permission) => permission.id));
  const isOn = (permission: Permission) => wanted[permission.id] ?? has.has(permission.id);
  const changedFields = FIELDS.filter((field) => values[field].trim() !== saved(field));
  const changedPermissions = permissions.filter((permission) => isOn(permission) !== has.has(permission.id));
  const changes = changedFields.length + changedPermissions.length;
  const guard = useUnsavedGuard(changes > 0);

  async function savePermissions(id: string) {
    for (const permission of changedPermissions) {
      if (isOn(permission)) await ignoring('ROLE_PERMISSION_ALREADY_ASSIGNED', roles.addPermission(id, permission.id));
      else await ignoring('ROLE_PERMISSION_NOT_ASSIGNED', roles.removePermission(id, permission.id));
    }
  }

  const reload = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.roles }),
    // The role may be one of ours.
    queryClient.invalidateQueries({ queryKey: keys.me }),
  ]);

  async function create(input: NamedInput) {
    const created = await roles.create(input);
    try {
      await savePermissions(created.id);
      toast(`The ${created.name} role was created.`);
    } catch (error) {
      toast(`The ${created.name} role was created, but not all permissions were added. ${errorText(error)}`, { failed: true });
    }
    await reload();
    guard.allow();
    await navigate(`/roles?role=${created.id}`, { replace: true });
  }

  async function update(existing: Role, input: NamedInput) {
    try {
      if (changedFields.length > 0) await roles.update(existing.id, input);
      await savePermissions(existing.id);
    } catch (error) {
      // Part of it may be saved. After reloading, only what is left counts as unsaved.
      await reload();
      throw error;
    }
    await reload();
    setEdits({});
    setWanted({});
    toast(`The ${input.name} role was saved.`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const invalid = checkNamed(values);
    setErrors(invalid);
    setProblem(null);
    if (Object.keys(invalid).length > 0) return focusFirstError(element);

    const input = { name: values.name.trim(), code: values.code.trim(), description: values.description.trim() };
    setBusy(true);
    try {
      if (role) await update(role, input);
      else await create(input);
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      if (Object.keys(fields).length > 0) focusFirstError(element);
      else setProblem(error);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setEdits({});
    setWanted({});
    setErrors({});
    setProblem(null);
  }

  const bind = (field: keyof NamedInput) => ({
    value: values[field],
    error: errors[field],
    disabled: !canEdit || busy,
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setEdits((current) => ({ ...current, [field]: field === 'code' ? value.toUpperCase() : value }));
    },
  });
  const tick = (permission: Permission, label?: string) => (
    <input
      type="checkbox"
      aria-label={label}
      checked={isOn(permission)}
      disabled={!canAssign || busy}
      onChange={(event) => {
        const { checked } = event.target;
        setWanted((current) => ({ ...current, [permission.id]: checked }));
      }}
    />
  );

  const builtIn = permissions.filter((permission) => permission.isSystem);
  const custom = customPermissions(permissions);
  return (
    <form className="stack grow" onSubmit={submit} noValidate>
      {system && (
        <Notice icon="lock">This is a system role. It always has every built-in permission and can’t be edited or deleted.</Notice>
      )}
      <Card
        title={role?.name ?? 'New role'}
        action={role && !system && can('ROLE_DELETE') && (
          <Button kind="danger" onClick={() => setDeleting(true)}>Delete role</Button>
        )}
      >
        <div className="fields">
          <Field label="Name" {...bind('name')} />
          <Field label="Code, saved in capitals" className="mono-input" spellCheck={false} {...bind('code')} />
        </div>
        <Field label="Description" optional={canEdit} {...bind('description')} />
      </Card>
      <Card
        title="Built-in permissions"
        about="The ones Simurgh checks on every request."
        action={<span className="muted">{builtIn.filter(isOn).length} of {builtIn.length} selected</span>}
        flush
      >
        <PermissionTable permissions={permissions} cell={tick} />
      </Card>
      {custom.length > 0 && (
        <Card title="Custom permissions" about="Added by your organization." flush>
          {custom.map((permission) => (
            <label key={permission.id} className="check-row">
              {tick(permission)}
              <span>{permissionLabel(permission)}</span>
              <span className="mono muted">{permission.code}</span>
            </label>
          ))}
        </Card>
      )}
      {problem !== null && <Alert>{errorText(problem)}</Alert>}
      {(canEdit || canAssign) && (
        <div className="card save-bar">
          <span className="muted" role="status">
            {changes === 0 ? 'No unsaved changes' : count(changes, 'unsaved change')}
          </span>
          <div className="actions">
            <Button onClick={reset} disabled={changes === 0 || busy}>Discard</Button>
            <Button type="submit" kind="primary" busy={busy} disabled={changes === 0}>
              {role ? 'Save role' : 'Create role'}
            </Button>
          </div>
        </div>
      )}
      {guard.dialog}
      {deleting && role && (
        <ConfirmDialog
          danger
          title={`Delete the ${role.name} role?`}
          action="Delete role"
          errors={{ RESOURCE_CONFLICT: 'Some users still have this role. Remove it from them, then delete it.' }}
          onConfirm={async () => {
            await roles.remove(role.id);
            toast(`The ${role.name} role was deleted.`);
            guard.allow();
            await navigate('/roles', { replace: true });
            await queryClient.invalidateQueries({ queryKey: keys.roleList });
          }}
          onClose={() => setDeleting(false)}
        >
          This can’t be undone. A role can only be deleted when no user has it.
        </ConfirmDialog>
      )}
    </form>
  );
}
