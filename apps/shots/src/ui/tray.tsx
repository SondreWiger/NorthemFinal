'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { addToCollection, createCollection, sendToCinderra, trayShots, type Result } from '@/actions';

/**
 * The tray: shots picked while browsing, kept in this browser across pages,
 * then sent as one batch to a collection or a Cinderra board.
 */
const KEY = 'sd-tray-v1';
const MAX = 200;

type Ctx = { ids: string[]; has: (id: string) => boolean; toggle: (id: string) => void; add: (ids: string[]) => void; clear: () => void; remove: (id: string) => void };
const TrayCtx = createContext<Ctx | null>(null);

export function useTray() {
  const c = useContext(TrayCtx);
  if (!c) throw new Error('TrayProvider missing');
  return c;
}

export function TrayProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    try { setIds(JSON.parse(localStorage.getItem(KEY) ?? '[]').filter((x: unknown) => typeof x === 'string').slice(0, MAX)); } catch { /* empty tray */ }
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) try { setIds(JSON.parse(e.newValue ?? '[]')); } catch { /* ignore */ } };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const save = useCallback((next: string[]) => {
    const v = next.slice(0, MAX);
    setIds(v);
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ }
  }, []);
  const value = useMemo<Ctx>(() => ({
    ids,
    has: (id) => ids.includes(id),
    toggle: (id) => save(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]),
    add: (more) => save([...ids, ...more.filter((x) => !ids.includes(x))]),
    remove: (id) => save(ids.filter((x) => x !== id)),
    clear: () => save([]),
  }), [ids, save]);
  return <TrayCtx.Provider value={value}>{children}</TrayCtx.Provider>;
}

/** The pick box on a still. */
export function Pick({ id }: { id: string }) {
  const t = useTray();
  const on = t.has(id);
  return (
    <button type="button" className="pick" aria-pressed={on} aria-label={on ? 'Remove from tray' : 'Add to tray'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); t.toggle(id); }}>
      <span />
    </button>
  );
}

/** "Pick all on this page". */
export function PickAll({ ids, label = 'Pick all' }: { ids: string[]; label?: string }) {
  const t = useTray();
  const all = ids.length > 0 && ids.every((i) => t.has(i));
  return (
    <button type="button" className="btn btn-sm" disabled={!ids.length}
      onClick={() => (all ? ids.forEach((i) => t.remove(i)) : t.add(ids))}>
      {all ? 'Unpick these' : `${label} (${ids.length})`}
    </button>
  );
}

/** Same as PickAll but for one shot, as a full button (shot page). */
export function PickButton({ id }: { id: string }) {
  const t = useTray();
  const on = t.has(id);
  return <button type="button" className={`btn ${on ? 'btn-accent' : ''}`} onClick={() => t.toggle(id)}>{on ? '✓ In the tray' : '+ Tray'}</button>;
}

type Thumb = Awaited<ReturnType<typeof trayShots>>[number];
type Col = { id: string; name: string };

export function TrayBar({ collections, cinderra }: { collections: Col[]; cinderra: boolean }) {
  const t = useTray();
  const [thumbs, setThumbs] = useState<Thumb[]>([]);
  const [open, setOpen] = useState<null | 'collection' | 'cinderra'>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const [title, setTitle] = useState('');
  const [col, setCol] = useState('');
  const [newName, setNewName] = useState('');

  const key = t.ids.join(',');
  useEffect(() => {
    if (!t.ids.length) { setThumbs([]); return; }
    let live = true;
    trayShots(t.ids).then((r) => { if (live) setThumbs(r); }).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!t.ids.length && !result?.href) return null;

  const run = (fn: () => Promise<Result>) => start(async () => { setResult(null); setResult(await fn()); });
  const toCollection = () => run(async () => (col === 'new' || !collections.length)
    ? createCollection(newName || 'Untitled', t.ids)
    : addToCollection(col || collections[0]!.id, t.ids));
  const toCinderra = () => run(() => sendToCinderra({ shotIds: t.ids, title: title || defaultTitle(thumbs) }));

  return (
    <aside className="tray" aria-label="Tray">
      <div className="tray-row">
        <div className="tray-count"><b>{String(t.ids.length).padStart(2, '0')}</b><span className="mono">in the tray</span></div>
        <div className="tray-thumbs">
          {thumbs.slice(0, 14).map((s) => (
            <button key={s.id} type="button" title={`Remove ${s.title}`} onClick={() => t.remove(s.id)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt="" />
            </button>
          ))}
          {thumbs.length > 14 ? <span className="mono dim">+{thumbs.length - 14}</span> : null}
        </div>
        <div className="tray-actions">
          <button type="button" className="btn btn-sm" onClick={() => { setOpen(open === 'collection' ? null : 'collection'); setResult(null); }}>Collection</button>
          <button type="button" className="btn btn-sm btn-accent" onClick={() => { setOpen(open === 'cinderra' ? null : 'cinderra'); setResult(null); }}>Send to Cinderra →</button>
          <button type="button" className="btn-x" title="Empty the tray" onClick={() => { t.clear(); setOpen(null); setResult(null); }}>×</button>
        </div>
      </div>
      {open === 'collection' ? (
        <div className="tray-panel">
          {collections.length ? (
            <label>Collection
              <select value={col} onChange={(e) => setCol(e.target.value)}>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                <option value="new">+ New collection…</option>
              </select>
            </label>
          ) : null}
          {col === 'new' || !collections.length ? <label>New collection<input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Night exteriors" autoFocus /></label> : null}
          <button type="button" className="btn btn-white" disabled={pending} onClick={toCollection}>{pending ? 'Saving…' : `Add ${t.ids.length}`}</button>
        </div>
      ) : null}
      {open === 'cinderra' ? (
        <div className="tray-panel">
          <label className="grow">Board title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={defaultTitle(thumbs)} /></label>
          <button type="button" className="btn btn-accent" disabled={pending || !cinderra} onClick={toCinderra}>{pending ? 'Building the board…' : `Make a board with ${t.ids.length}`}</button>
          {!cinderra ? <span className="mono dim">Cinderra isn’t connected on this deployment yet.</span> : null}
        </div>
      ) : null}
      {result?.message ? (
        <div className={`tray-msg ${result.ok ? 'ok' : 'bad'}`} role="status">
          <span>{result.message}</span>
          {result.href ? (result.href.startsWith('http')
            ? <a className="btn btn-sm btn-white" href={result.href} target="_blank" rel="noreferrer">Open in Cinderra ↗</a>
            : <Link className="btn btn-sm btn-white" href={result.href}>Open →</Link>) : null}
        </div>
      ) : null}
    </aside>
  );
}

function defaultTitle(thumbs: Thumb[]) {
  const films = [...new Set(thumbs.map((s) => s.title))];
  if (!films.length) return 'Mood board';
  return films.length === 1 ? `${films[0]} — reference` : `${films.slice(0, 2).join(' + ')}${films.length > 2 ? ` + ${films.length - 2}` : ''} — reference`;
}
