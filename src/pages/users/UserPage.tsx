import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, errorText, fieldErrors } from '../../api/errors';
import { users } from '../../api/identity';
import type { User, UserChanges } from '../../api/types';
import { keys, useUser } from '../../app/queries';
import { endOwnSession, useSession } from '../../app/session';
import { dateTime, displayName } from '../../lib/format';
import { checkEmail, checkPassword, checkPersonName, checkUsername, focusFirstError, found } from '../../lib/validate';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Button, ButtonLink, Field } from '../../ui/controls';
import { Alert, Avatar, Card, Facts, LoadError, Loading, PageHeader, StatusBadge } from '../../ui/layout';
import { PasswordField } from '../../ui/PasswordField';
import { toast } from '../../ui/toast';
import { useTitle } from '../../ui/useTitle';
import { useUnsavedGuard } from '../../ui/useUnsavedGuard';
import { StatusActions } from './StatusActions';
import { UserAccess } from './UserAccess';

export function UserPage() {
  const { id = '' } = useParams();
  const { can } = useSession();
  const { data: user, error, refetch } = useUser(id);
  useTitle(user ? displayName(user) : 'User');

  // A malformed id in the address is a 400, which means the same to the person.
  if (!user && error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return (
      <PageHeader title="User not found" about="This user may have been deleted.">
        <ButtonLink to="/users">Go to all users</ButtonLink>
      </PageHeader>
    );
  }
  if (!user) return error ? <LoadError error={error} retry={() => void refetch()} /> : <Loading />;

  return (
    <>
      <div className="page-header">
        <div className="user-title">
          <Avatar user={user} large />
          <div>
            <div className="title-line"><h1>{displayName(user)}</h1><StatusBadge status={user.status} /></div>
            <p className="muted">{user.email ?? 'No email set'}</p>
          </div>
        </div>
        <div className="actions"><StatusActions user={user} prominent /></div>
      </div>
      <div className="split" key={user.id}>
        <div className="stack">
          <Profile user={user} />
          <UserAccess user={user} />
        </div>
        <div className="stack side">
          <Card title="Account">
            <Facts
              stacked
              items={[
                ['Sign-in', user.status === 'ACTIVE' ? 'Allowed' : `Blocked, because the account is ${user.status.toLowerCase()}`],
                ['Created', dateTime(user.createdAt)],
                ['Last changed', dateTime(user.updatedAt)],
                ['User ID', <span className="mono">{user.id}</span>],
              ]}
            />
          </Card>
          {can('USER_PASSWORD_RESET') && <SetPassword user={user} />}
          {can('USER_DELETE') && <DeleteUser user={user} />}
        </div>
      </div>
    </>
  );
}

const PROFILE = ['firstname', 'lastname', 'username', 'email'] as const;
type ProfileField = (typeof PROFILE)[number];

function Profile({ user }: { user: User }) {
  const { user: me, can } = useSession();
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Partial<Record<ProfileField, string>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const saved = (field: ProfileField) => user[field] ?? '';
  const value = (field: ProfileField) => edits[field] ?? saved(field);
  const changed = PROFILE.filter((field) => value(field).trim() !== saved(field));
  const guard = useUnsavedGuard(changed.length > 0);

  const save = useMutation({
    mutationFn: (changes: UserChanges) => users.update(user.id, changes),
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.user(user.id), updated);
      setEdits({});
      toast('Profile saved.');
      if (user.id === me.id) void queryClient.invalidateQueries({ queryKey: keys.me });
      return queryClient.invalidateQueries({ queryKey: keys.users });
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    // simurgh-core ignores blank values, so it can't clear one that was saved.
    const cleared = (field: ProfileField) => !value(field).trim() && saved(field)
      ? 'This can be changed but not emptied.' : undefined;
    const check = {
      firstname: () => cleared('firstname') ?? checkPersonName(value('firstname')),
      lastname: () => cleared('lastname') ?? checkPersonName(value('lastname')),
      username: () => checkUsername(value('username')),
      email: () => cleared('email') ?? checkEmail(value('email')),
    };
    const invalid = found(Object.fromEntries(changed.map((field) => [field, check[field]()])));
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return focusFirstError(element);

    save.mutate(Object.fromEntries(changed.map((field) => [field, value(field).trim()])), {
      onError: (error) => {
        setErrors(fieldErrors(error));
        focusFirstError(element);
      },
    });
  }

  const bind = (field: ProfileField) => ({
    value: value(field),
    error: errors[field],
    disabled: !can('USER_UPDATE'),
    onChange: (event: { target: { value: string } }) => {
      const next = event.target.value;
      setEdits((current) => ({ ...current, [field]: next }));
    },
  });

  const unexplained = save.error && Object.keys(fieldErrors(save.error)).length === 0;
  return (
    <form onSubmit={submit} noValidate>
      <Card
        title="Profile"
        about="Usernames and emails are saved in lowercase and must be unique."
        action={can('USER_UPDATE') && (
          <Button type="submit" kind="primary" busy={save.isPending} disabled={changed.length === 0}>Save changes</Button>
        )}
      >
        {unexplained && <Alert>{errorText(save.error)}</Alert>}
        <div className="fields">
          <Field label="First name" {...bind('firstname')} />
          <Field label="Last name" {...bind('lastname')} />
          <Field label="Username" autoCapitalize="none" spellCheck={false} {...bind('username')} />
          <Field label="Email" type="email" {...bind('email')} />
        </div>
      </Card>
      {guard.dialog}
    </form>
  );
}

function SetPassword({ user }: { user: User }) {
  const { user: me } = useSession();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string>();
  const [asking, setAsking] = useState(false);
  const isMe = user.id === me.id;

  function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = checkPassword(password);
    setProblem(invalid);
    if (!invalid) setAsking(true);
  }

  return (
    <Card title="Set a new password">
      <form className="stack" onSubmit={submit} noValidate>
        <PasswordField
          label="New password"
          hint="6 to 72 characters"
          error={problem}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <p className="muted small">This signs the person out everywhere. Give them the new password yourself.</p>
        <Button type="submit">Set password</Button>
      </form>
      {asking && (
        <ConfirmDialog
          title={isMe ? 'Set a new password for yourself?' : `Set a new password for ${displayName(user)}?`}
          action="Set password"
          onConfirm={async () => {
            await users.resetPassword(user.id, password);
            setPassword('');
            toast('The new password is set.');
            if (isMe) endOwnSession();
          }}
          onClose={() => setAsking(false)}
        >
          {isMe
            ? 'You will be signed out on every device, including this one. To stay signed in here, change it under “Profile and password” instead.'
            : 'The old password stops working now, and they will be signed out everywhere.'}
        </ConfirmDialog>
      )}
    </Card>
  );
}

function DeleteUser({ user }: { user: User }) {
  const { user: me } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const isMe = user.id === me.id;

  return (
    <Card title="Delete user">
      <p>Removes the account for good. To only stop someone signing in, disable them instead.</p>
      <Button kind="danger" onClick={() => setAsking(true)}>Delete user</Button>
      {asking && (
        <ConfirmDialog
          danger
          title={`Delete ${isMe ? 'your own account' : displayName(user)}?`}
          action="Delete user"
          onConfirm={async () => {
            await users.remove(user.id);
            toast(`${displayName(user)} was deleted.`);
            if (isMe) return endOwnSession();
            await navigate('/users');
            queryClient.removeQueries({ queryKey: keys.user(user.id) });
            await queryClient.invalidateQueries({ queryKey: keys.users });
          }}
          onClose={() => setAsking(false)}
        >
          This removes the account and ends all of its sessions. It can’t be undone.
        </ConfirmDialog>
      )}
    </Card>
  );
}
