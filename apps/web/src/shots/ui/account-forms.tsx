'use client';
import { useActionState } from 'react';
import { changePassword, deleteStillroomData, saveName, type AccountState } from '../account-actions';

function Notice({ s }: { s: AccountState | null }) {
  return s?.message ? <div className={`notice ${s.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{s.message}</div> : null;
}

export function NameForm({ name }: { name: string }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(saveName, null);
  return (
    <form action={run} className="stack">
      <label>Name<input name="name" defaultValue={name} maxLength={80} required /></label>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
    </form>
  );
}

export function PasswordForm({ reset }: { reset: boolean }) {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(changePassword, null);
  return (
    <form action={run} className="stack">
      {reset ? <div className="notice notice-ok">You’re signed in from the reset link. Choose a new password.</div> : null}
      <div className="fields">
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus={reset} /></label>
        <label>Repeat it<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
      </div>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Change password'}</button></div>
    </form>
  );
}

export function DeleteDataForm() {
  const [s, run, pending] = useActionState<AccountState | null, FormData>(deleteStillroomData, null);
  return (
    <form action={run} className="stack">
      <label>Type DELETE to confirm<input name="confirm" autoComplete="off" required /></label>
      <Notice s={s} />
      <div className="form-actions"><button className="btn btn-danger" disabled={pending}>{pending ? 'Deleting…' : 'Delete my Stillroom content'}</button></div>
    </form>
  );
}
