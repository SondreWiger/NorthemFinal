'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@northem/core/supabase/browser';
import { addShots, knownHashes, startPack, type NewShot } from '@/shots/actions';
import { fileHash, prepare } from '@/shots/palette';
import { IMAGE_ACCEPT, looksLikeImage } from '@/shots/video';
import { FrameGrabber, type Handover } from '@/shots/ui/frames';
import { findYouTube } from '@/shots/yt-link';

const MAX = 300;
const PARALLEL = 4;

type Item = {
  key: string; file: File; preview: string | null; scene: string; timecode: string; hash?: string;
  state: 'reading' | 'ready' | 'duplicate' | 'uploading' | 'done' | 'failed';
  prepared?: Awaited<ReturnType<typeof prepare>>; error?: string; uploaded?: NewShot;
};

/**
 * Batch upload. Drop files or whole folders, paste from the clipboard, or grab
 * frames from a video. Each picture is read in the browser (resized, a
 * thumbnail made, its palette read, its file hashed so repeats are skipped)
 * and goes straight to storage with retries before the rows are written.
 * If some uploads fail, pressing the button again only sends those.
 */
export function Uploader({ filmId, userId, demo, reviewed, children }: { filmId: string; userId: string; demo: boolean; reviewed: boolean; children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [drag, setDrag] = useState(false);
  const [mode, setMode] = useState<'stills' | 'video'>('stills');
  const [link, setLink] = useState<Handover | null>(null);
  // A YouTube link pasted or dropped anywhere on the uploader goes to the frame grabber.
  const handOver = useCallback((url: string) => { setMode('video'); setLink((l) => ({ url, n: (l?.n ?? 0) + 1 })); }, []);
  const [note, setNote] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const router = useRouter();

  useEffect(() => () => itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), []);

  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const addFiles = useCallback(async (files: File[]) => {
    const pics = files.filter(looksLikeImage).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const skipped = files.length - pics.length;
    const room = MAX - itemsRef.current.length;
    const fresh = pics.slice(0, Math.max(0, room)).map<Item>((file) => ({
      key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, preview: null,
      scene: '', timecode: guessTimecode(file.name), state: 'reading',
    }));
    if (!fresh.length) {
      setMsg({ ok: false, text: pics.length ? `That is the limit of ${MAX} stills for one pack. Send these, then start another.` : 'No pictures in that. Stills can be JPEG, PNG, WebP, TIFF, DPX, EXR, PSD and most other image files.' });
      return;
    }
    setMsg(skipped || pics.length > fresh.length ? { ok: true, text: [skipped ? `${skipped} ${skipped === 1 ? 'file isn’t a picture' : 'files aren’t pictures'} and ${skipped === 1 ? 'was' : 'were'} left out.` : '', pics.length > fresh.length ? `Only the first ${fresh.length} fit in this pack (${MAX} max).` : ''].filter(Boolean).join(' ') } : null);
    setItems((list) => [...list, ...fresh]);

    // Hash first (cheap), check against the film and the queue, then read the rest a few at a time.
    const seen = new Set(itemsRef.current.map((i) => i.hash).filter(Boolean));
    const hashes = await Promise.all(fresh.map((it) => fileHash(it.file).catch(() => '')));
    const known = new Set(await knownHashes(filmId, hashes.filter(Boolean)).catch(() => [] as string[]));
    const todo: Item[] = [];
    fresh.forEach((it, i) => {
      const h = hashes[i]!;
      if (h && (known.has(h) || seen.has(h))) patch(it.key, { hash: h, state: 'duplicate', error: known.has(h) ? 'Already in this film' : 'Already in this batch' });
      else { if (h) seen.add(h); it.hash = h; todo.push(it); }
    });
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const it = todo[next++]!;
        try {
          const p = await prepare(it.file);
          patch(it.key, { prepared: p, preview: URL.createObjectURL(p.thumb), hash: it.hash, state: 'ready' });
        } catch (e) {
          patch(it.key, { state: 'failed', error: e instanceof Error && e.message.includes('Export') ? e.message : 'Can’t read this picture' });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, todo.length) }, worker));
  }, [filmId]);

  // Paste pictures straight from the clipboard (a screenshot, a copied frame),
  // or a YouTube link, which opens in the frame grabber.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length && mode === 'stills') { e.preventDefault(); void addFiles(files.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], `pasted-${Date.now()}-${i}.${f.type.split('/')[1] || 'png'}`, { type: f.type })))); return; }
      const url = findYouTube(e.clipboardData?.getData('text') ?? '');
      if (url) { e.preventDefault(); handOver(url); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles, mode, handOver]);

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setDrag(false);
    if (!e.dataTransfer.files.length) {
      const url = findYouTube(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
      if (url) handOver(url);
      return;
    }
    const entries = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => Boolean(x));
    if (entries.some((x) => x.isDirectory)) void addFiles(await readEntries(entries));
    else void addFiles([...e.dataTransfer.files]);
  };

  const uploadOne = async (it: Item, db: ReturnType<typeof supabaseBrowser>): Promise<NewShot | null> => {
    if (it.uploaded) return it.uploaded;
    const p = it.prepared!;
    const id = crypto.randomUUID();
    const path = `${userId}/${id}.jpg`;
    const thumbPath = `${userId}/${id}_t.jpg`;
    patch(it.key, { state: 'uploading', error: undefined });
    for (let attempt = 0; attempt < 3; attempt++) {
      const [a, b] = await Promise.all([
        db.storage.from('shots').upload(path, p.blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true }),
        db.storage.from('shots').upload(thumbPath, p.thumb, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true }),
      ]);
      if (!a.error) {
        const shot: NewShot = { storage_path: path, thumb_path: b.error ? null : thumbPath, file_hash: it.hash || null, width: p.width, height: p.height, palette: p.palette, hue: p.hue, scene: it.scene, timecode: it.timecode };
        patch(it.key, { state: 'done', uploaded: shot });
        return shot;
      }
      if (attempt === 2) { patch(it.key, { state: 'failed', error: a.error.message }); return null; }
      await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
    }
    return null;
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (demo) { setMsg({ ok: false, text: 'This is the demo library. Connect Supabase to upload.' }); return; }
    const ready = itemsRef.current.filter((i) => (i.state === 'ready' || (i.state === 'failed' && i.prepared)) && i.prepared);
    if (!ready.length) { setMsg({ ok: false, text: 'Add some stills first.' }); return; }
    setBusy(true); setMsg(null);
    const fd = new FormData(e.currentTarget);
    const pack = await startPack(filmId, String(fd.get('pack_note') ?? ''));
    if (!pack.ok || !pack.id) { setBusy(false); setMsg({ ok: false, text: pack.message ?? 'Could not start the upload.' }); return; }
    const db = supabaseBrowser();
    const uploads: NewShot[] = [];
    let done = 0;
    setProgress({ done, total: ready.length });
    let next = 0;
    const worker = async () => {
      while (next < ready.length) {
        const it = ready[next++]!;
        const s = await uploadOne(it, db);
        if (s) uploads.push(s);
        setProgress({ done: ++done, total: ready.length });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    let added = 0;
    let lastError = '';
    for (let i = 0; i < uploads.length; i += 50) {
      const batch = uploads.slice(i, i + 50);
      const r = await addShots(filmId, batch, fd, pack.id);
      if (r.ok) added += batch.length; else lastError = r.message ?? 'Could not save.';
    }
    setBusy(false); setProgress(null);
    const failed = ready.length - uploads.length;
    if (added) {
      const waiting = pack.message === 'pending';
      if (failed) {
        // Keep the failed ones so they can be sent again; drop what went through.
        setItems((l) => l.filter((i) => i.state === 'failed'));
        setMsg({ ok: false, text: `${added} sent${waiting ? ' for review' : ''}. ${failed} failed to upload: press the button to try those again.` });
        router.refresh();
        return;
      }
      setMsg({ ok: true, text: `${added} ${added === 1 ? 'still' : 'stills'} ${waiting ? 'sent for review' : 'added'}.${lastError ? ` Some could not be saved: ${lastError}` : ''}` });
      router.push(waiting ? '/submissions' : `/films/${filmId}`);
      router.refresh();
    } else {
      setMsg({ ok: false, text: lastError || 'Nothing uploaded. Check your connection and try again.' });
    }
  };

  const ready = items.filter((i) => i.state === 'ready' || (i.state === 'failed' && i.prepared)).length;
  const reading = items.filter((i) => i.state === 'reading').length;
  const dupes = items.filter((i) => i.state === 'duplicate').length;

  return (
    // The frame grabber has its own form (the YouTube box), so it sits outside
    // the pack form: a form inside a form makes the browser reload the page.
    <div className="stack">
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'stills'} onClick={() => setMode('stills')}>Stills{items.length ? ` (${items.length})` : ''}</button>
        <button type="button" role="tab" aria-selected={mode === 'video'} onClick={() => setMode('video')}>Grab from a video</button>
      </div>
      {mode === 'video' ? <FrameGrabber room={MAX - items.length} link={link} onAdd={(files, n) => { void addFiles(files); if (!note) setNote(n); setMode('stills'); }} /> : null}
      <form onSubmit={submit} className="stack">
        <div className="stack" style={mode === 'video' ? { display: 'none' } : undefined}>
          <div
            className={`drop ${drag ? 'on' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            onClick={() => input.current?.click()}
            role="button" tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
            <b>{items.length ? `${items.length} ${items.length === 1 ? 'still' : 'stills'} in this pack` : 'Drop stills or a folder here'}</b>
            <span>{items.length ? 'Drop more, paste, or click to choose files' : `or click to choose, or paste (Ctrl/⌘ V) · JPEG, PNG, WebP, TIFF, DPX, EXR, PSD… · up to ${MAX}`}</span>
            <span className="row" style={{ justifyContent: 'center' }} onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => folder.current?.click()}>Choose a folder</button>
            </span>
            <input ref={input} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={(e) => { if (e.target.files) void addFiles([...e.target.files]); e.target.value = ''; }} />
            <input ref={folder} type="file" multiple hidden {...{ webkitdirectory: '' }} onChange={(e) => { if (e.target.files) void addFiles([...e.target.files]); e.target.value = ''; }} />
          </div>

          {items.length ? (
            <>
              <div className="row between">
                <span className="dim small">
                  {[`${ready} ready`, reading ? `${reading} reading` : '', dupes ? `${dupes} already there (skipped)` : ''].filter(Boolean).join(' · ')}
                </span>
                <div className="row">
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => {
                    const first = items.find((i) => i.scene)?.scene;
                    if (first) setItems((l) => l.map((i) => (i.scene ? i : { ...i, scene: first })));
                  }}>Fill empty scenes from the first</button>
                  {dupes ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => setItems((l) => l.filter((i) => i.state !== 'duplicate'))}>Remove skipped</button> : null}
                  <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => { items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)); setItems([]); }}>Clear all</button>
                </div>
              </div>
              <div className="queue">
                {items.map((it) => (
                  <div key={it.key} className="q" data-s={it.state}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {it.preview ? <img src={it.preview} alt="" /> : <div className="qph">{it.state === 'reading' ? 'Reading…' : it.file.name}</div>}
                    {it.prepared ? <div className="qpal">{it.prepared.palette.map((c) => <i key={c} style={{ background: c }} />)}</div> : null}
                    <input value={it.scene} onChange={(e) => patch(it.key, { scene: e.target.value })} placeholder="Scene (optional)" aria-label="Scene" disabled={it.state === 'duplicate'} />
                    <div className="row between">
                      <span className="qs" title={it.file.name}>{it.error ?? (it.state === 'reading' ? 'Reading…' : it.state === 'uploading' ? 'Uploading…' : it.state === 'done' ? 'Uploaded' : [it.timecode, it.prepared ? `${it.prepared.width}×${it.prepared.height}` : ''].filter(Boolean).join(' · '))}</span>
                      {it.state !== 'uploading' && it.state !== 'done' ? <button type="button" className="btn-x" onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))} aria-label="Remove">×</button> : null}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <p className="dim small">The details below apply to every still in this pack. You can edit single stills afterwards.</p>
        {children}

        <fieldset className="fs">
          <legend>About this pack<small>{reviewed ? 'Read by the reviewer. Public packs are checked before anyone else sees them.' : 'For your own records.'}</small></legend>
          <label>Where the stills come from<textarea name="pack_note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} placeholder="E.g. frame grabs from the 4K Blu-ray, our own production stills, the DP’s published set" /></label>
        </fieldset>

        {progress ? (
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
            <i style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            <span>Uploading {progress.done} of {progress.total}</span>
          </div>
        ) : null}
        {msg ? <div className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{msg.text}</div> : null}
        <div className="form-actions">
          {reviewed ? <span className="dim small" style={{ marginRight: 'auto' }}>This film is public: the pack goes to review first. You can follow it under Submissions.</span> : null}
          <button className="btn btn-primary" disabled={busy || !ready || reading > 0}>{busy ? 'Uploading…' : reading ? `Reading ${reading}…` : `${reviewed ? 'Submit' : 'Upload'} ${ready || ''} ${ready === 1 ? 'still' : 'stills'}${reviewed ? ' for review' : ''}`}</button>
        </div>
      </form>
    </div>
  );
}

/** Every file in dropped folders (and their subfolders). */
async function readEntries(entries: FileSystemEntry[]): Promise<File[]> {
  const out: File[] = [];
  const walk = async (e: FileSystemEntry): Promise<void> => {
    if (out.length > MAX * 4) return;
    if (e.isFile) {
      const f = await new Promise<File | null>((res) => (e as FileSystemFileEntry).file(res, () => res(null)));
      if (f && !f.name.startsWith('.')) out.push(f);
    } else if (e.isDirectory) {
      const reader = (e as FileSystemDirectoryEntry).createReader();
      // readEntries returns at most 100 at a time.
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((res) => reader.readEntries(res, () => res([])));
        if (!batch.length) break;
        for (const c of batch) await walk(c);
      }
    }
  };
  for (const e of entries) await walk(e);
  return out;
}

/** "film_01-12-44.jpg" → "01:12:44", a common way grabs are named. */
function guessTimecode(name: string) {
  const m = name.match(/(\d{1,2})[._:-](\d{2})[._:-](\d{2})/);
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}:${m[3]}` : '';
}
