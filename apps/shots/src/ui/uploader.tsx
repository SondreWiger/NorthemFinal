'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@northem/core/supabase/browser';
import { addShots, type NewShot } from '@/actions';
import { prepare } from '@/palette';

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
export function Uploader({ filmId, userId, demo, children }: { filmId: string; userId: string; demo: boolean; children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [drag, setDrag] = useState(false);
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
      const r = await addShots(filmId, uploads.slice(i, i + 50), fd);
      if (r.ok) added += Math.min(50, uploads.length - i); else lastError = r.message ?? 'Could not save.';
    }
    setBusy(false);
    if (added) {
      setMsg({ ok: true, text: `${added} ${added === 1 ? 'still' : 'stills'} added.${lastError ? ` Some failed: ${lastError}` : ''}` });
      router.push(`/films/${filmId}`);
      router.refresh();
    } else {
      setMsg({ ok: false, text: lastError || 'Nothing uploaded.' });
    }
  };

  const ready = items.filter((i) => i.state === 'ready').length;

  return (
    <form onSubmit={submit} className="stack">
      <div
        className={`drop ${drag ? 'on' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
      >
        <b className="huge">{items.length ? String(items.length).padStart(2, '0') : 'Drop'}<i>.</i></b>
        <span className="mono">{items.length ? `${items.length} stills · drop more or click` : 'Drop stills here, or click to pick · up to 100 at once'}</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {items.length ? (
        <div className="queue">
          {items.map((it, n) => (
            <div key={it.key} className="q" data-s={it.state}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.preview} alt="" />
              <span className="q-n mono">{String(n + 1).padStart(2, '0')}</span>
              {it.prepared ? <div className="still-pal">{it.prepared.palette.map((c) => <i key={c} style={{ background: c }} />)}</div> : null}
              <input value={it.scene} onChange={(e) => patch(it.key, { scene: e.target.value })} placeholder="Scene (optional)" aria-label="Scene" />
              <div className="row between">
                <span className="mono dim">{it.state === 'failed' ? it.error : it.state === 'reading' ? 'Reading…' : it.state === 'uploading' ? 'Uploading…' : it.state === 'done' ? 'Uploaded' : it.prepared?.hue}</span>
                {it.state === 'ready' || it.state === 'failed' ? <button type="button" className="btn-x" onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}>×</button> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="shared-note">
        <span className="mono">Shared details</span>
        <p className="muted">Whatever you fill in below goes on every still in this batch. Fine-tune single shots afterwards.</p>
      </div>
      {children}

      {msg ? <div className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{msg.text}</div> : null}
      <div className="row sticky-submit">
        <button className="btn btn-accent" disabled={busy || !ready}>{busy ? 'Uploading…' : `Upload ${ready || ''} ${ready === 1 ? 'still' : 'stills'}`}</button>
      </div>
    </form>
  );
}

/** "film_01-12-44.jpg" → "01:12:44", a common way grabs are named. */
function guessTimecode(name: string) {
  const m = name.match(/(\d{1,2})[._:-](\d{2})[._:-](\d{2})/);
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}:${m[3]}` : '';
}
