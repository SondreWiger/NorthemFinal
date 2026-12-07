'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@northem/core/supabase/browser';
import { addShots, startPack, type NewShot } from '@/shots/actions';
import { prepare } from '@/shots/palette';
import { FrameGrabber } from '@/shots/ui/frames';

type Item = {
  key: string; file: File; preview: string; scene: string; timecode: string;
  state: 'reading' | 'ready' | 'uploading' | 'done' | 'failed';
  prepared?: Awaited<ReturnType<typeof prepare>>; error?: string;
};

/**
 * Batch upload: drop any number of stills, give each a scene name if you
 * like, set the details they share once, and they upload straight to storage
 * from the browser (no 4.5 MB request cap) before the rows are written.
 */
export function Uploader({ filmId, userId, demo, reviewed, children }: { filmId: string; userId: string; demo: boolean; reviewed: boolean; children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [drag, setDrag] = useState(false);
  const [mode, setMode] = useState<'stills' | 'video'>('stills');
  const [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const addFiles = (files: FileList | File[]) => {
    const fresh = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, 100).map<Item>((file) => ({
      key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, preview: URL.createObjectURL(file),
      scene: '', timecode: guessTimecode(file.name), state: 'reading',
    }));
    setItems((list) => [...list, ...fresh].slice(0, 100));
    for (const it of fresh) {
      prepare(it.file).then((p) => patch(it.key, { prepared: p, state: 'ready' })).catch(() => patch(it.key, { state: 'failed', error: 'Can’t read this picture' }));
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (demo) { setMsg({ ok: false, text: 'This is the demo library. Connect Supabase to upload.' }); return; }
    const ready = items.filter((i) => i.state === 'ready' && i.prepared);
    if (!ready.length) { setMsg({ ok: false, text: 'Drop some stills in first.' }); return; }
    setBusy(true); setMsg(null);
    const fd = new FormData(e.currentTarget);
    const pack = await startPack(filmId, String(fd.get('pack_note') ?? ''));
    if (!pack.ok || !pack.id) { setBusy(false); setMsg({ ok: false, text: pack.message ?? 'Could not start the upload.' }); return; }
    const db = supabaseBrowser();
    const uploads: NewShot[] = [];
    // A few at a time: quick, and kind to phone connections.
    for (let i = 0; i < ready.length; i += 4) {
      await Promise.all(ready.slice(i, i + 4).map(async (it) => {
        patch(it.key, { state: 'uploading' });
        const path = `${userId}/${crypto.randomUUID()}.jpg`;
        const { error } = await db.storage.from('shots').upload(path, it.prepared!.blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
        if (error) { patch(it.key, { state: 'failed', error: error.message }); return; }
        const p = it.prepared!;
        uploads.push({ storage_path: path, width: p.width, height: p.height, palette: p.palette, hue: p.hue, scene: it.scene, timecode: it.timecode });
        patch(it.key, { state: 'done' });
      }));
    }
    let added = 0;
    let lastError = '';
    for (let i = 0; i < uploads.length; i += 50) {
      const r = await addShots(filmId, uploads.slice(i, i + 50), fd, pack.id);
      if (r.ok) added += Math.min(50, uploads.length - i); else lastError = r.message ?? 'Could not save.';
    }
    setBusy(false);
    if (added) {
      const waiting = pack.message === 'pending';
      setMsg({ ok: true, text: `${added} ${added === 1 ? 'still' : 'stills'} ${waiting ? 'sent for review' : 'added'}.${lastError ? ` Some failed: ${lastError}` : ''}` });
      router.push(waiting ? '/submissions' : `/films/${filmId}`);
      router.refresh();
    } else {
      setMsg({ ok: false, text: lastError || 'Nothing uploaded.' });
    }
  };

  const ready = items.filter((i) => i.state === 'ready').length;

  return (
    <form onSubmit={submit} className="stack">
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'stills'} onClick={() => setMode('stills')}>Stills{items.length ? ` (${items.length})` : ''}</button>
        <button type="button" role="tab" aria-selected={mode === 'video'} onClick={() => setMode('video')}>Grab from a video</button>
      </div>
      {mode === 'video' ? <FrameGrabber room={100 - items.length} onAdd={(files, n) => { addFiles(files); if (!note) setNote(n); setMode('stills'); }} /> : null}
      <div className="stack" style={mode === 'video' ? { display: 'none' } : undefined}>
      <div
        className={`drop ${drag ? 'on' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
        <b>{items.length ? `${items.length} ${items.length === 1 ? 'still' : 'stills'} queued` : 'Drop stills here'}</b>
        <span>{items.length ? 'Drop more, or click to choose files' : 'or click to choose files · JPG, PNG, WebP · up to 100 at once'}</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {items.length ? (
        <div className="queue">
          {items.map((it) => (
            <div key={it.key} className="q" data-s={it.state}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.preview} alt="" />
              {it.prepared ? <div className="qpal">{it.prepared.palette.map((c) => <i key={c} style={{ background: c }} />)}</div> : null}
              <input value={it.scene} onChange={(e) => patch(it.key, { scene: e.target.value })} placeholder="Scene (optional)" aria-label="Scene" />
              <div className="row between">
                <span className="qs">{it.state === 'failed' ? it.error : it.state === 'reading' ? 'Reading…' : it.state === 'uploading' ? 'Uploading…' : it.state === 'done' ? 'Uploaded' : it.prepared?.hue}</span>
                {it.state === 'ready' || it.state === 'failed' ? <button type="button" className="btn-x" onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}>×</button> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      </div>

      <p className="dim small">The details below apply to every still in this batch. You can edit single stills afterwards.</p>
      {children}

      <fieldset className="fs">
        <legend>About this pack<small>{reviewed ? 'Read by the reviewer. Public packs are checked before anyone else sees them.' : 'For your own records.'}</small></legend>
        <label>Where the stills come from<textarea name="pack_note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} placeholder="E.g. frame grabs from the 4K Blu-ray, our own production stills, the DP’s published set" /></label>
      </fieldset>

      {msg ? <div className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{msg.text}</div> : null}
      <div className="form-actions">
        {reviewed ? <span className="dim small" style={{ marginRight: 'auto' }}>This film is public: the pack goes to review first. You can follow it under Submissions.</span> : null}
        <button className="btn btn-primary" disabled={busy || !ready}>{busy ? 'Uploading…' : `${reviewed ? 'Submit' : 'Upload'} ${ready || ''} ${ready === 1 ? 'still' : 'stills'}${reviewed ? ' for review' : ''}`}</button>
      </div>
    </form>
  );
}

/** "film_01-12-44.jpg" → "01:12:44", a common way grabs are named. */
function guessTimecode(name: string) {
  const m = name.match(/(\d{1,2})[._:-](\d{2})[._:-](\d{2})/);
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}:${m[3]}` : '';
}
