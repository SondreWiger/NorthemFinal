'use client';
import { useActionState } from 'react';
import { reviewFilm, reviewPack, type Result } from '../actions';

/** Approve, or reject with a reason the sender will read. */
export function ReviewForm({ id, kind }: { id: string; kind: 'pack' | 'film' }) {
  const [s, run, pending] = useActionState<Result | null, FormData>(kind === 'pack' ? reviewPack : reviewFilm, null);
  if (s?.ok) return <div className="notice notice-ok" role="status">{s.message}</div>;
  return (
    <form action={run} className="review-form">
      <input type="hidden" name="id" value={id} />
      <textarea name="review_note" rows={2} maxLength={2000} placeholder="Reason, if you reject it (the sender sees this)" aria-label="Reason" />
      {s?.message ? <div className="notice notice-bad" role="status">{s.message}</div> : null}
      <div className="row">
        <button className="btn btn-danger btn-sm" name="decision" value="reject" disabled={pending}>Reject</button>
        <button className="btn btn-primary btn-sm" name="decision" value="approve" disabled={pending}>Approve</button>
      </div>
    </form>
  );
}
