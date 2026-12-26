import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { errorText, fieldErrors } from '../../api/errors';
import { users } from '../../api/identity';
import type { User } from '../../api/types';
import { keys, useRoles } from '../../app/queries';
import { useSession } from '../../app/session';
import { displayName } from '../../lib/format';
import { checkEmail, checkPassword, checkPersonName, checkUsername, focusFirstError, found } from '../../lib/validate';
import { Button, ButtonLink, Checkbox, Field } from '../../ui/controls';
import { Alert, Card, LoadError, Loading, PageHeader } from '../../ui/layout';
import { PasswordField } from '../../ui/PasswordField';
import { toast } from '../../ui/toast';
import { useUnsavedGuard } from '../../ui/useUnsavedGuard';

const EMPTY = { firstname: '', lastname: '', username: '', email: '', password: '' };

export function NewUserPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canAssign = can('ROLE_ASSIGN') && can('ROLE_READ');
  const roles = useRoles(canAssign);

  const [form, setForm] = useState(EMPTY);
  const [chosen, setChosen] = useState<string[]>([]);
  const [activate, setActivate] = useState(can('USER_UPDATE'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const guard = useUnsavedGuard(Object.values(form).some(Boolean) || chosen.length > 0);

  const bind = (name: keyof typeof EMPTY) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setForm((current) => ({ ...current, [name]: value }));
    },
  });

  /** Roles and activation are separate requests. If one fails, the user still exists. */
  async function finish(user: User) {
    try {
      for (const role of chosen) await users.addRole(user.id, role);
      if (activate) await users.activate(user.id);
      toast(`${displayName(user)} was created.`);
    } catch (error) {
      toast(`${displayName(user)} was created, but setting it up didn’t finish. ${errorText(error)}`, { failed: true });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const invalid = found({
      firstname: checkPersonName(form.firstname),
      lastname: checkPersonName(form.lastname),
      username: checkUsername(form.username),
      email: checkEmail(form.email),
      password: checkPassword(form.password),
    });
    setErrors(invalid);
    setProblem(null);
    if (Object.keys(invalid).length > 0) return focusFirstError(element);

    setBusy(true);
    try {
      const user = await users.create({
        username: form.username.trim(),
        email: form.email.trim(),
        firstname: form.firstname.trim() || undefined,
        lastname: form.lastname.trim() || undefined,
        password: form.password,
      });
      await finish(user);
      void queryClient.invalidateQueries({ queryKey: keys.users });
      guard.allow();
      void navigate(can('USER_READ') ? `/users/${user.id}` : '/');
    } catch (error) {
      const fields = fieldErrors(error);
      setErrors(fields);
      if (Object.keys(fields).length > 0) focusFirstError(element);
      else setProblem(error);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      <PageHeader title="New user" />
      <div className="split">
        <div className="stack">
          <Card title="Profile" about="Usernames and emails are saved in lowercase and must be unique.">
            <div className="fields">
              <Field label="First name" optional {...bind('firstname')} />
              <Field label="Last name" optional {...bind('lastname')} />
              <Field label="Username" hint="3 to 100 characters" autoCapitalize="none" spellCheck={false} {...bind('username')} />
              <Field label="Email" type="email" {...bind('email')} />
            </div>
          </Card>
          <Card title="Password" about="Give it to the person yourself. They can change it after signing in.">
            <div className="fields">
              <PasswordField label="Password" hint="6 to 72 characters" {...bind('password')} />
            </div>
          </Card>
          {canAssign && (
            <Card title="Roles" about="Roles decide what this person can do.">
              {roles.data ? roles.data.map((role) => (
                <Checkbox
                  key={role.id}
                  label={role.name}
                  detail={role.description}
                  checked={chosen.includes(role.id)}
                  onChange={(event) => setChosen(event.target.checked
                    ? [...chosen, role.id]
                    : chosen.filter((id) => id !== role.id))}
                />
              )) : roles.error
                ? <LoadError error={roles.error} retry={() => void roles.refetch()} />
                : <Loading />}
            </Card>
          )}
        </div>
        <div className="stack side">
          <Card title="Create">
            {can('USER_UPDATE') ? (
              <Checkbox
                label="Activate now"
                detail="New users can’t sign in until they are activated."
                checked={activate}
                onChange={(event) => setActivate(event.target.checked)}
              />
            ) : <p>This person can’t sign in until an administrator activates the account.</p>}
            {problem !== null && <Alert>{errorText(problem)}</Alert>}
            <Button type="submit" kind="primary" busy={busy}>{busy ? 'Creating…' : 'Create user'}</Button>
            <ButtonLink to="/users">Cancel</ButtonLink>
          </Card>
        </div>
      </div>
      {guard.dialog}
    </form>
  );
}
