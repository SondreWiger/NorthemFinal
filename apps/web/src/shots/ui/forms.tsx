'use client';
import { useActionState } from 'react';
import type { Result } from '@/shots/actions';

/** A form bound to a server action, with the pending state and the answer. */
export function ActionForm({ action, children, submit, className = 'stack', id }: {
  action: (prev: Result | null, fd: FormData) => Promise<Result>;
  children: React.ReactNode; submit: string; className?: string; id?: string;
}) {
  const [state, run, pending] = useActionState<Result | null, FormData>(action, null);
  return (
    <form action={run} className={className}>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {children}
      {state?.message ? <div className={`notice ${state.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{state.message}</div> : null}
      <div className="form-actions"><button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : submit}</button></div>
    </form>
  );
}

export function Confirm({ action, id, label, question }: { action: (fd: FormData) => Promise<void>; id: string; label: string; question: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-sm btn-danger">{label}</button>
    </form>
  );
}
