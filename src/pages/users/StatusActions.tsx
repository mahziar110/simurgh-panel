import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorText } from '../../api/errors';
import { users } from '../../api/identity';
import type { User } from '../../api/types';
import { keys } from '../../app/queries';
import { endOwnSession, useSession } from '../../app/session';
import { displayName } from '../../lib/format';
import { Button } from '../../ui/controls';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { toast } from '../../ui/toast';

type Action = 'activate' | 'unlock' | 'lock' | 'disable';

const DONE: Record<Action, string> = {
  activate: 'is now active',
  unlock: 'is now unlocked',
  lock: 'is now locked',
  disable: 'is now disabled',
};

/** The status changes that make sense for the user's current status. */
export function StatusActions({ user, prominent }: { user: User; prominent?: boolean }) {
  const { user: me, can } = useSession();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<'lock' | 'disable' | null>(null);
  const isMe = user.id === me.id;
  const name = displayName(user);

  const change = useMutation({
    mutationFn: (action: Action) => users[action](user.id),
    onSuccess: (updated, action) => {
      toast(`${name} ${DONE[action]}.`);
      if (isMe && (action === 'lock' || action === 'disable')) return endOwnSession();
      queryClient.setQueryData(keys.user(user.id), updated);
      return queryClient.invalidateQueries({ queryKey: keys.users });
    },
  });

  if (!can('USER_UPDATE')) return null;

  const restore = (action: 'activate' | 'unlock') =>
    change.mutate(action, { onError: (error) => toast(errorText(error), { failed: true }) });

  return (
    <>
      {user.status === 'ACTIVE' && <Button icon="lock" onClick={() => setAsking('lock')}>Lock</Button>}
      {user.status === 'LOCKED' && (
        <Button icon="check" kind={prominent ? 'primary' : 'default'} busy={change.isPending} onClick={() => restore('unlock')}>
          Unlock
        </Button>
      )}
      {(user.status === 'PENDING' || user.status === 'DISABLED') && (
        <Button icon="check" kind={prominent ? 'primary' : 'default'} busy={change.isPending} onClick={() => restore('activate')}>
          Activate
        </Button>
      )}
      {user.status !== 'DISABLED' && <Button icon="slash" onClick={() => setAsking('disable')}>Disable</Button>}
      {asking && (
        <ConfirmDialog
          title={`${asking === 'lock' ? 'Lock' : 'Disable'} ${isMe ? 'your own account' : name}?`}
          action={asking === 'lock' ? 'Lock user' : 'Disable user'}
          onConfirm={() => change.mutateAsync(asking)}
          onClose={() => setAsking(null)}
        >
          {isMe
            ? 'You will be signed out now, and you can’t sign in again until another administrator restores the account.'
            : `They will be signed out everywhere now and can’t sign in until you ${asking === 'lock' ? 'unlock' : 'activate'} the account.`}
        </ConfirmDialog>
      )}
    </>
  );
}
