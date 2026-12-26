import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { errorText, fieldErrors } from '../api/errors';
import { permissions } from '../api/identity';
import type { NamedInput, Permission } from '../api/types';
import { keys, usePermissions } from '../app/queries';
import { useSession } from '../app/session';
import { count, dateTime } from '../lib/format';
import { customPermissions } from '../lib/permissions';
import { checkNamed, focusFirstError } from '../lib/validate';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Button, Field } from '../ui/controls';
import { Alert, Card, LoadError, Loading, PageHeader } from '../ui/layout';
import { toast } from '../ui/toast';

export function PermissionsPage() {
  const { can } = useSession();
  const queryClient = useQueryClient();
  const list = usePermissions();
  const [editing, setEditing] = useState<Permission | null>(null);
  const [deleting, setDeleting] = useState<Permission | null>(null);

  // Roles show permission names, so they are out of date too.
  const reload = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.permissions }),
    queryClient.invalidateQueries({ queryKey: keys.roles }),
  ]);

  const custom = customPermissions(list.data ?? []);
  const system = (list.data ?? []).filter((permission) => permission.isSystem);
  const canChange = can('PERMISSION_UPDATE') || can('PERMISSION_DELETE');
  const showForm = editing !== null || can('PERMISSION_CREATE');

  return (
    <>
      <PageHeader title="Permissions" about="Single rights that you group into roles." />
      {!list.data ? (
        list.error ? <LoadError error={list.error} retry={() => void list.refetch()} /> : <Loading />
      ) : (
        <div className="split">
          <div className="stack">
            <Card
              title="Custom permissions"
              about="Added by your organization, for your own use. One that a role has can’t be deleted."
              action={<span className="muted">{count(custom.length, 'permission')}</span>}
              flush
            >
              {custom.length === 0 ? <p className="state muted">There are no custom permissions yet.</p> : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Code</th>
                        <th scope="col">Name</th>
                        <th scope="col">Description</th>
                        <th scope="col">Created</th>
                        {canChange && <th scope="col">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {custom.map((permission) => (
                        <tr key={permission.id} className={permission.id === editing?.id ? 'selected' : undefined}>
                          <th scope="row" className="mono">{permission.code}</th>
                          <td>{permission.name}</td>
                          <td>{permission.description}</td>
                          <td>{dateTime(permission.createdAt)}</td>
                          {canChange && (
                            <td>
                              <span className="row-actions">
                                {can('PERMISSION_UPDATE') && (
                                  <button type="button" className="text-button" onClick={() => setEditing(permission)}>Edit</button>
                                )}
                                {can('PERMISSION_DELETE') && (
                                  <button type="button" className="text-button text-danger" onClick={() => setDeleting(permission)}>Delete</button>
                                )}
                              </span>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <Card
              title="System permissions"
              about="The ones Simurgh checks on every request. They can’t be changed."
              action={<span className="muted">{count(system.length, 'permission')}</span>}
              flush
            >
              <div className="table-scroll">
                <table className="compact">
                  <thead><tr><th scope="col">Code</th><th scope="col">What it allows</th></tr></thead>
                  <tbody>
                    {system.map((permission) => (
                      <tr key={permission.id}>
                        <th scope="row" className="mono">{permission.code}</th>
                        <td>{permission.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
          {showForm && (
            <div className="side">
              <PermissionForm key={editing?.id ?? 'new'} permission={editing} onDone={() => setEditing(null)} onSaved={reload} />
            </div>
          )}
        </div>
      )}
      {deleting && (
        <ConfirmDialog
          danger
          title={`Delete ${deleting.code}?`}
          action="Delete permission"
          errors={{ RESOURCE_CONFLICT: 'A role still has this permission. Remove it from the role, then delete it.' }}
          onConfirm={async () => {
            await permissions.remove(deleting.id);
            if (editing?.id === deleting.id) setEditing(null);
            toast(`${deleting.code} was deleted.`);
            await reload();
          }}
          onClose={() => setDeleting(null)}
        >
          This can’t be undone. A permission can only be deleted when no role has it.
        </ConfirmDialog>
      )}
    </>
  );
}

const EMPTY: NamedInput = { name: '', code: '', description: '' };

function PermissionForm({ permission, onDone, onSaved }: {
  permission: Permission | null;
  onDone: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [form, setForm] = useState<NamedInput>(
    permission ? { ...permission, description: permission.description ?? '' } : EMPTY,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const invalid = checkNamed(form);
    setErrors(invalid);
    setProblem(null);
    if (Object.keys(invalid).length > 0) return focusFirstError(element);

    const input = { name: form.name.trim(), code: form.code.trim(), description: form.description.trim() };
    setBusy(true);
    try {
      const saved = permission ? await permissions.update(permission.id, input) : await permissions.create(input);
      toast(`${saved.code} was ${permission ? 'saved' : 'created'}.`);
      setForm(EMPTY);
      onDone();
      await onSaved();
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      if (Object.keys(fields).length > 0) focusFirstError(element);
      else setProblem(error);
    } finally {
      setBusy(false);
    }
  }

  const bind = (field: keyof NamedInput) => ({
    value: form[field],
    error: errors[field],
    onChange: (event: { target: { value: string } }) => {
      const value = field === 'description' ? event.target.value : event.target.value.toUpperCase();
      setForm((current) => ({ ...current, [field]: value }));
    },
  });

  return (
    <Card title={permission ? 'Edit permission' : 'New permission'}>
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Name" hint="Saved in capitals" {...bind('name')} />
        <Field label="Code" hint="Saved in capitals, such as REPORT_EXPORT" className="mono-input" spellCheck={false} {...bind('code')} />
        <Field label="Description" optional {...bind('description')} />
        {problem !== null && <Alert>{errorText(problem)}</Alert>}
        <Button type="submit" kind="primary" busy={busy}>{permission ? 'Save permission' : 'Create permission'}</Button>
        {permission && <Button onClick={onDone}>Cancel</Button>}
      </form>
    </Card>
  );
}
