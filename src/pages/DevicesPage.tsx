import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, errorText } from '../api/errors';
import { auth } from '../api/identity';
import { keys, useSessions } from '../app/queries';
import { endOwnSession } from '../app/session';
import { count, dateTime, deviceName } from '../lib/format';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Button } from '../ui/controls';
import { LoadError, Loading, PageHeader } from '../ui/layout';
import { toast } from '../ui/toast';

export function DevicesPage() {
  const queryClient = useQueryClient();
  const sessions = useSessions();
  const [asking, setAsking] = useState(false);

  const revoke = useMutation({
    mutationFn: auth.revokeSession,
    onSuccess: () => toast('The device is signed out.'),
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'SESSION_NOT_FOUND') return;
      toast(errorText(error), { failed: true });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.sessions }),
  });

  // This device first, then the most recently used.
  const list = sessions.data?.toSorted((a, b) =>
    Number(b.current) - Number(a.current)
    || (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt));

  return (
    <>
      <PageHeader title="Signed-in devices" about="If you don’t recognize a device, sign it out and change your password.">
        <Button kind="danger" onClick={() => setAsking(true)}>Sign out everywhere</Button>
      </PageHeader>
      {!list ? (
        sessions.error ? <LoadError error={sessions.error} retry={() => void sessions.refetch()} /> : <Loading />
      ) : (
        <section className="card" aria-label="Signed-in devices">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Device</th>
                  <th scope="col">IP address</th>
                  <th scope="col">Signed in</th>
                  <th scope="col">Last active</th>
                  <th scope="col">Ends</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((session) => (
                  <tr key={session.id}>
                    <th scope="row" className="strong" title={session.userAgent ?? undefined}>{deviceName(session.userAgent)}</th>
                    <td className="mono">{session.ipAddress ?? 'Unknown'}</td>
                    <td>{dateTime(session.createdAt)}</td>
                    <td>{dateTime(session.lastUsedAt ?? session.createdAt)}</td>
                    <td>{dateTime(session.expiresAt)}</td>
                    <td>
                      {session.current ? <span className="yes">This device</span> : (
                        <button
                          type="button"
                          className="text-button"
                          disabled={revoke.isPending}
                          onClick={() => revoke.mutate(session.id)}
                        >
                          Sign out
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="card-note muted small">{count(list.length, 'device')}</p>
        </section>
      )}
      {asking && (
        <ConfirmDialog
          danger
          title="Sign out everywhere?"
          action="Sign out everywhere"
          onConfirm={async () => {
            await auth.logoutAll();
            endOwnSession();
          }}
          onClose={() => setAsking(false)}
        >
          This signs you out on every device, including this one.
        </ConfirmDialog>
      )}
    </>
  );
}
