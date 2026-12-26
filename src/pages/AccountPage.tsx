import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ApiError, errorText, fieldErrors } from '../api/errors';
import { auth } from '../api/identity';
import { keys } from '../app/queries';
import { useSession } from '../app/session';
import { dateTime, displayName } from '../lib/format';
import { checkPassword, focusFirstError, found } from '../lib/validate';
import { Button, ButtonLink } from '../ui/controls';
import { Alert, Card, Facts, PageHeader } from '../ui/layout';
import { PasswordField } from '../ui/PasswordField';
import { toast } from '../ui/toast';

export function AccountPage() {
  const { user, can } = useSession();
  const canEdit = can('USER_READ') && can('USER_UPDATE');
  return (
    <>
      <PageHeader title="Profile and password" />
      <div className="split">
        <div className="stack">
          <Card
            title="Profile"
            about={canEdit ? undefined : 'Ask an administrator to change these.'}
            action={canEdit && <ButtonLink to={`/users/${user.id}`}>Edit profile</ButtonLink>}
          >
            <Facts
              items={[
                ['Name', displayName(user) === user.username ? 'Not set' : displayName(user)],
                ['Username', user.username],
                ['Email', user.email ?? 'Not set'],
                ['Created', dateTime(user.createdAt)],
              ]}
            />
          </Card>
          <ChangePassword />
        </div>
      </div>
    </>
  );
}

function ChangePassword() {
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const invalid = found({ current: current ? undefined : 'Enter your current password.', next: checkPassword(next) });
    setErrors(invalid);
    setProblem(null);
    if (Object.keys(invalid).length > 0) return focusFirstError(element);

    setBusy(true);
    try {
      await auth.changePassword(current, next);
      setCurrent('');
      setNext('');
      toast('Your password is changed. Your other devices are signed out.');
      void queryClient.invalidateQueries({ queryKey: keys.sessions });
    } catch (error) {
      const { newPassword } = fieldErrors(error);
      if (newPassword) setErrors({ next: newPassword });
      // The one validation error without a field name that can reach here is a wrong current password.
      else if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') setErrors({ current: error.message });
      else setProblem(error);
      focusFirstError(element);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Change password" about="You stay signed in here. Your other devices are signed out.">
      <form className="stack" onSubmit={submit} noValidate>
        <div className="fields">
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            value={current}
            error={errors.current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <PasswordField
            label="New password"
            hint="6 to 72 characters"
            value={next}
            error={errors.next}
            onChange={(event) => setNext(event.target.value)}
          />
        </div>
        {problem !== null && <Alert>{errorText(problem)}</Alert>}
        <div><Button type="submit" kind="primary" busy={busy}>Change password</Button></div>
      </form>
    </Card>
  );
}
