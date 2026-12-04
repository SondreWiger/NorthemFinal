'use client';
import { useActionState, useState } from 'react';
import { authAction, type AuthState } from './auth-actions';

export function LoginForm({ next }: { next: string }) {
  const [magic, setMagic] = useState(false);
  const [state, run, pending] = useActionState<AuthState | null, FormData>(authAction, null);
  return (
    <form action={run} className="stack">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={magic ? 'magic' : 'password'} />
      <label>E-post<input name="email" type="email" autoComplete="email" required /></label>
      {!magic ? <label>Passord<input name="password" type="password" autoComplete="current-password" required /></label> : null}
      {state?.message ? <div className={`notice ${state.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{state.message}</div> : null}
      <button className="btn btn-white" disabled={pending}>{pending ? 'Et øyeblikk…' : magic ? 'Send meg en lenke' : 'Logg inn'}</button>
      <button type="button" className="btn btn-sm" onClick={() => setMagic(!magic)}>{magic ? 'Bruk passord' : 'Bruk e-postlenke'}</button>
    </form>
  );
}
