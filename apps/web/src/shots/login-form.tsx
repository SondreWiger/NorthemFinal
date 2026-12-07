'use client';
import { useActionState, useState } from 'react';
import Link from 'next/link';
import { forgotPassword, signIn, signUp, type AuthState } from './auth-actions';

function Notice({ s }: { s: AuthState | null }) {
  return s?.message ? <div className={`notice ${s.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{s.message}</div> : null;
}

export function LoginForm({ next }: { next: string }) {
  const [magic, setMagic] = useState(false);
  const [state, run, pending] = useActionState<AuthState | null, FormData>(signIn, null);
  return (
    <form action={run} className="stack">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={magic ? 'magic' : 'password'} />
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      {!magic ? (
        <label>
          <span className="row between">Password<Link href="/forgot" className="dim">Forgot it?</Link></span>
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
      ) : null}
      <Notice s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? 'One moment…' : magic ? 'Email me a sign-in link' : 'Sign in'}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMagic(!magic)}>{magic ? 'Use a password instead' : 'Email me a link instead'}</button>
    </form>
  );
}

export function SignupForm() {
  const [state, run, pending] = useActionState<AuthState | null, FormData>(signUp, null);
  if (state?.ok) return <Notice s={state} />;
  return (
    <form action={run} className="stack">
      <label>Name<input name="name" autoComplete="name" required maxLength={80} /></label>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" minLength={8} required /><span className="dim small">At least 8 characters.</span></label>
      <label className="check"><input type="checkbox" name="terms" required /><span>I accept the <Link href="/terms" target="_blank">terms</Link> and the <Link href="/privacy" target="_blank">privacy policy</Link>.</span></label>
      <Notice s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? 'Creating account…' : 'Create Northem account'}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, run, pending] = useActionState<AuthState | null, FormData>(forgotPassword, null);
  return (
    <form action={run} className="stack">
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <Notice s={state} />
      <button className="btn btn-primary" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</button>
    </form>
  );
}
