'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCollection, sendToCinderra, setShareLink, type Result } from '@/shots/actions';

export function NewCollection() {
  const [name, setName] = useState('');
  const [r, setR] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="newcol" onSubmit={(e) => { e.preventDefault(); start(async () => { const res = await createCollection(name); setR(res); if (res.ok && res.href) router.push(res.href); }); }}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection name" aria-label="Collection name" />
      <button className="btn btn-primary" disabled={pending || !name.trim()}>{pending ? 'Creating…' : 'Create'}</button>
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
      <button className="btn btn-primary" disabled={pending || !ready || !shotIds.length} onClick={() => go(false)}>{pending ? 'Sending…' : 'Send to Cinderra'}</button>
        {boardHref ? <button className="btn" disabled={pending || !ready} onClick={() => go(true)}>Add to last board</button> : null}
        {boardHref ? <a className="btn btn-ghost" href={boardHref} target="_blank" rel="noreferrer">Open board ↗</a> : null}
      {!ready ? <span className="dim">Cinderra is not connected on this deployment.</span> : null}
      {r?.message ? (
        <div className={`notice ${r.ok ? 'notice-ok' : 'notice-bad'}`} role="status">
          {r.message} {r.href ? <a href={r.href} target="_blank" rel="noreferrer">Open in Cinderra ↗</a> : null}
        </div>
      ) : null}
    </div>
  );
}

export type ExportShot = { id: string; url: string; film: string; year: number | null; scene: string | null; dp: string | null; director: string | null; focal: number | null; aperture: string | null; camera: string | null; lens: string | null; size: string | null; light: string | null; timecode: string | null; tags: string[]; page: string };

/** Downloads the stills as a ZIP, with a CSV of their details and a short README. Built in the browser. */
export function DownloadZip({ name, shots }: { name: string; shots: ExportShot[] }) {
  const [state, setState] = useState('');
  const go = async () => {
    const { zip, csv } = await import('@/shots/zip');
    const entries: { name: string; data: Uint8Array }[] = [];
    const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'still';
    let failed = 0;
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]!;
      setState(`Fetching ${i + 1} of ${shots.length}…`);
      try {
        const r = await fetch(s.url);
        if (!r.ok) throw new Error(String(r.status));
        const data = new Uint8Array(await r.arrayBuffer());
        entries.push({ name: `${String(i + 1).padStart(3, '0')} ${safe(s.film)}${s.scene ? ` - ${safe(s.scene)}` : ''}.jpg`, data });
      } catch { failed++; }
    }
    const rows: (string | number | null)[][] = [['#', 'film', 'year', 'director', 'cinematographer', 'scene', 'focal_mm', 'aperture', 'camera', 'lens', 'shot_size', 'light', 'timecode', 'tags', 'stillroom']];
    shots.forEach((s, i) => rows.push([i + 1, s.film, s.year, s.director, s.dp, s.scene, s.focal, s.aperture, s.camera, s.lens, s.size, s.light, s.timecode, s.tags.join('; '), s.page]));
    const enc = new TextEncoder();
    entries.push({ name: 'stills.csv', data: enc.encode(csv(rows)) });
    entries.push({ name: 'README.txt', data: enc.encode(`${name}\nDownloaded from Stillroom (sd.northem.group) on ${new Date().toISOString().slice(0, 10)}.\n\nThese stills belong to the people who made the films. Use them as reference for study and planning, with the film credited.\nstills.csv lists each still's film and the details known about how it was shot.\n`) });
    const blob = zip(entries);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${safe(name)}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    setState(failed ? `Done. ${failed} could not be fetched.` : '');
  };
  return (
    <>
      <button type="button" className="btn" onClick={go} disabled={!shots.length || Boolean(state && state.startsWith('Fetching'))}>{state.startsWith('Fetching') ? state : 'Download ZIP'}</button>
      {state && !state.startsWith('Fetching') ? <span className="dim small">{state}</span> : null}
    </>
  );
}

/** Turns the collection's share link on or off, and copies it. */
export function ShareLink({ id, token, base }: { id: string; token: string | null; base: string }) {
  const [t, setT] = useState(token);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState('');
  const url = t ? `${base}/s/${t}` : '';
  const toggle = (on: boolean) => start(async () => {
    setMsg('');
    const r = await setShareLink(id, on);
    if (r.ok) setT(on ? r.id ?? null : null); else setMsg(r.message ?? 'Could not change the link.');
  });
  return (
    <div className="sharelink">
      <div className="row between">
        <div>
          <b>Share link</b>
          <p className="dim small">{t ? 'Anyone with the link can see these stills, without an account. Stills that are private to you or your company are included.' : 'Off. Turn it on to send this collection to someone without an account.'}</p>
        </div>
        <button type="button" className={`btn btn-sm ${t ? '' : 'btn-primary'}`} disabled={pending} onClick={() => toggle(!t)}>{t ? 'Turn off' : 'Create link'}</button>
      </div>
      {t ? (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
          <button type="button" className="btn btn-sm" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied' : 'Copy'}</button>
          <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => toggle(true)} title="Make a new link; the old one stops working">New link</button>
        </div>
      ) : null}
      {msg ? <p className="small" style={{ color: 'var(--bad)' }}>{msg}</p> : null}
    </div>
  );
}
