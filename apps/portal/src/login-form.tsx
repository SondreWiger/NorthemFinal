'use client';
import { useActionState, useState } from 'react';
import { authAction, resetPassword, type AuthState } from './auth-actions';

export function LoginForm({ next, email: initialEmail, allowSignup = true, startInSignup = false }: { next: string; email?: string; allowSignup?: boolean; startInSignup?: boolean }) {
  const [mode, setMode] = useState<'password' | 'magic' | 'signup'>(startInSignup ? 'signup' : 'password');
  const [state, run, pending] = useActionState<AuthState | null, FormData>(authAction, null);
  const [reset, runReset] = useActionState<AuthState | null, FormData>(resetPassword, null);
  // React resets a form after its action runs, so a wrong password used to
  // wipe the email too. Keep the address in state so only the password clears.
  const [email, setEmail] = useState(initialEmail ?? '');
  const [show, setShow] = useState(false);
  const msg = reset?.message ? reset : state;
  return (
    <form action={run} className="stack">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={mode} />
      <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required autoFocus={!initialEmail} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {mode !== 'magic' ? (
        <div className="field"><label htmlFor="password">Password</label>
          <div style={{ position: 'relative' }}>
            <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 8 : undefined} autoFocus={Boolean(initialEmail)} style={{ width: '100%', paddingRight: 64 }} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShow((v) => !v)} aria-pressed={show} style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}>{show ? 'Hide' : 'Show'}</button>
          </div>
        </div>
      ) : null}
      {msg?.message ? <div className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{msg.message}</div> : null}
      <button className="btn btn-primary" disabled={pending}>
        {pending ? 'One moment…' : mode === 'magic' ? 'Email me a sign-in link' : mode === 'signup' ? 'Create account' : 'Sign in'}
      </button>
      <div className="divider">or</div>
      <div className="row" style={{ justifyContent: 'center' }}>
        {mode !== 'magic' ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('magic')}>Use a magic link</button> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('password')}>Use a password</button>}
        {allowSignup && mode !== 'signup' ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('signup')}>Create an account</button> : null}
        {mode === 'password' ? <button type="submit" formAction={runReset} formNoValidate className="btn btn-ghost btn-sm">Forgot password</button> : null}
      </div>
    </form>
  );
}
