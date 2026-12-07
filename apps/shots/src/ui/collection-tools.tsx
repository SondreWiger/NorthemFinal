'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCollection, sendToCinderra, type Result } from '@/actions';

export function NewCollection() {
  const [name, setName] = useState('');
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="newcol" onSubmit={(e) => { e.preventDefault(); start(async () => { const res = await createCollection(name); setR(res); if (res.ok && res.href) router.push(res.href); }); }}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection: Night exteriors, Window light…" aria-label="Collection name" />
      <button className="btn btn-accent" disabled={pending || !name.trim()}>{pending ? 'Making…' : '+ Make'}</button>
      {r && !r.ok ? <span className="notice notice-bad">{r.message}</span> : null}
    </form>
  );
}

/** Send a whole collection to Cinderra, as a new board or onto the board it went to last time. */
export function SendCollection({ id, name, shotIds, boardHref, ready }: { id: string; name: string; shotIds: string[]; boardHref: string | null; ready: boolean }) {
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const go = (append: boolean) => start(async () => { setR(null); setR(await sendToCinderra({ shotIds, title: name, collectionId: id, append })); });
  return (
    <div className="send">
      <div className="send-h"><span className="mono">→ Cinderra</span><b>{shotIds.length} shots as a mood board</b></div>
      <div className="row">
        <button className="btn btn-accent" disabled={pending || !ready || !shotIds.length} onClick={() => go(false)}>{pending ? 'Building…' : 'New board'}</button>
        {boardHref ? <button className="btn" disabled={pending || !ready} onClick={() => go(true)}>Add to last board</button> : null}
        {boardHref ? <a className="btn btn-sm" href={boardHref} target="_blank" rel="noreferrer">Open last board ↗</a> : null}
      </div>
      {!ready ? <span className="mono dim">Cinderra isn’t connected on this deployment yet.</span> : null}
      {r?.message ? (
        <div className={`notice ${r.ok ? 'notice-ok' : 'notice-bad'}`} role="status">
          {r.message} {r.href ? <a href={r.href} target="_blank" rel="noreferrer"><b>Open in Cinderra ↗</b></a> : null}
        </div>
      ) : null}
    </div>
  );
}
