import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { login } from '../api/client';
import { errorText } from '../api/errors';
import { getEndReason } from '../api/tokens';
import { useSignedIn } from '../app/session';
import { ThemeButton } from '../app/Shell';
import { Button, Field } from '../ui/controls';
import { Alert, Notice } from '../ui/layout';
import { PasswordField } from '../ui/PasswordField';
import { useTitle } from '../ui/useTitle';

export function LoginPage() {
  const signedIn = useSignedIn();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useTitle('Sign in');

  if (signedIn) return <Navigate to={from ?? '/'} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setProblem('Enter your username and password.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      await login(username.trim(), password);
    } catch (error) {
      setProblem(errorText(error));
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-side">
        <div className="login-top">
          <span className="brand"><img src="/simurgh.png" alt="" />Simurgh</span>
          <ThemeButton />
        </div>
        <main>
          <form onSubmit={submit} noValidate>
            <div>
              <h1>Sign in to your account</h1>
              <p className="muted">Use the username your administrator gave you.</p>
            </div>
            {problem
              ? <Alert>{problem}</Alert>
              : getEndReason() === 'expired' && <Notice icon="lock">Your session has ended. Sign in again to carry on.</Notice>}
            <Field
              label="Username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
            <PasswordField
              label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Button type="submit" kind="primary" busy={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
            <p className="muted">Forgot your password, or is your account locked? Ask your administrator for help.</p>
          </form>
        </main>
        <span className="muted small">Simurgh Core is licensed under AGPL-3.0</span>
      </div>
      <div className="login-brand">
        <img src="/simurgh-mark.webp" alt="" />
        <div>
          <p className="login-title">Monitoring &amp; Observability Platform</p>
          <p>Monitor, understand and manage your infrastructure and software systems through one platform.</p>
        </div>
      </div>
    </div>
  );
}
