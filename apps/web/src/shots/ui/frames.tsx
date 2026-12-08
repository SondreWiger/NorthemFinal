'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findYouTube } from '@/shots/yt-link';
import { CUT, difference, looksLikeVideo, openFFmpeg, openNative, seek, timecode, VIDEO_ACCEPT, type Engine, type Thumb } from '@/shots/video';

type YtFormat = { itag: number; mime: string; width: number; height: number; fps: number; hdr: boolean; label: string };
type Source = { name: string; src?: string; file?: File; note: string };
type Sample = Thumb & { cut: boolean };

const EVERY = [0, 1, 2, 5, 10, 20];

/**
 * Frame generator: open a video file (any format) or a YouTube link, scrub
 * and step through it, read a contact sheet with the cuts marked, pick
 * frames, and hand them to the uploader as full-resolution JPEGs.
 */
/** A link handed over by the uploader (pasted or dropped there); n changes on every hand-over. */
export type Handover = { url: string; n: number };

export function FrameGrabber({ onAdd, room, link }: { onAdd: (files: File[], note: string) => void; room: number; link?: Handover | null }) {
  const [source, setSource] = useState<Source | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [yt, setYt] = useState('');
  const [dl, setDl] = useState<string | null>(null);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [every, setEvery] = useState(0);
  const [cutsOnly, setCutsOnly] = useState(false);
  const [picks, setPicks] = useState<Map<number, string>>(new Map());
  const [t, setT] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const player = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abort.current?.abort();
    engine?.close();
    samples.forEach((s) => URL.revokeObjectURL(s.url));
    setEngine(null); setSource(null); setSamples([]); setPicks(new Map()); setPreview(null); setError(''); setStatus(''); setT(0);
  }, [engine, samples]);

  useEffect(() => () => abort.current?.abort(), []);

  const open = async (s: Source, low?: string, fps?: number) => {
    reset();
    setSource(s); setError(''); setStatus('Opening…');
    try {
      let e: Engine;
      try {
        if (!s.src) throw new Error('no src');
        e = await openNative(s.src, { lowSrc: low, fps });
      } catch (err) {
        if (!s.file) throw err;
        e = await openFFmpeg(s.file, setStatus);
      }
      setEngine(e); setStatus('');
    } catch (err) {
      setStatus(''); setSource(null);
      setError(err instanceof Error && err.message !== 'timeout' ? err.message : 'Could not open this video.');
    }
  };

  const openFile = (f: File | undefined) => {
    if (!f) return;
    if (!looksLikeVideo(f)) { setError('That doesn’t look like a video file.'); return; }
    void open({ name: f.name, file: f, src: URL.createObjectURL(f), note: `Frame grabs from ${f.name}` });
  };

  const openYt = async (link = yt) => {
    if (!link.trim()) return;
    reset();
    setDl(null);
    setError(''); setStatus('Asking YouTube for the streams… this can take up to half a minute.');
    let r: Response | null = null;
    let timedOut = false;
    try { r = await fetch(`/api/stillroom/yt/info?url=${encodeURIComponent(link.trim())}`, { signal: AbortSignal.timeout(60_000) }); }
    catch (e) { timedOut = e instanceof DOMException && e.name === 'TimeoutError'; }
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) {
      setStatus('');
      if (j.download && typeof j.id === 'string') setDl(j.id);
      setError(j.error ?? (r?.status === 401 ? 'Your session ran out. Sign in again and retry.'
        : timedOut ? 'YouTube took too long to answer. Try again, or download the video and drop the file in instead.'
        : 'YouTube could not be reached. Download the video and drop the file in instead.'));
      return;
    }
    const probe = document.createElement('video');
    const playable = (j.formats as YtFormat[]).filter((f) => probe.canPlayType(f.mime) !== '');
    const best = playable.find((f) => !f.hdr) ?? playable[0];
    const small = [...playable].reverse().find((f) => f.height >= 240 && !f.hdr) ?? best;
    if (!best) { setStatus(''); setError('This browser can’t play any of the streams YouTube offers for this video.'); return; }
    const url = (f: YtFormat) => `/api/stillroom/yt/stream?v=${j.id}&itag=${f.itag}`;
    await open({ name: `${j.title} · ${best.label}`, src: url(best), note: `Frame grabs from YouTube (${best.label}): https://youtu.be/${j.id}` }, url(small!), best.fps || undefined);
  };

  // A link pasted or dropped on the uploader opens straight away.
  useEffect(() => {
    if (!link) return;
    setYt(link.url);
    void openYt(link.url);
  }, [link?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Contact sheet: re-read whenever the engine or spacing changes.
  useEffect(() => {
    if (!engine) return;
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setSamples((old) => { old.forEach((s) => URL.revokeObjectURL(s.url)); return []; });
    const step = every || Math.min(20, Math.max(engine.kind === 'ffmpeg' ? 2 : 1, Math.round(engine.duration / 240)));
    let prev: Thumb | null = null;
    engine.sample(null, step, (th) => {
      if (ac.signal.aborted) { URL.revokeObjectURL(th.url); return; }
      const cut = !prev || difference(prev.sig, th.sig) > CUT;
      prev = th;
      setSamples((l) => [...l, { ...th, cut }]);
    }, ac.signal).catch((e) => { if (!ac.signal.aborted) setError(String(e?.message ?? e)); });
    return () => ac.abort();
  }, [engine, every]);

  const go = useCallback(async (to: number) => {
    if (!engine) return;
    const x = Math.max(0, Math.min(to, Math.max(0, engine.duration - 1 / engine.fps)));
    setT(x);
    if (engine.kind === 'native' && player.current) { player.current.pause(); await seek(player.current, x).catch(() => undefined); }
    else {
      const b = await engine.grab(x, { preview: true }).catch(() => null);
      if (b) setPreview((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); });
    }
  }, [engine]);

  useEffect(() => { if (engine) void go(Math.min(1, engine.duration / 2)); }, [engine]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (time: number, thumb?: string) => setPicks((m) => {
    const n = new Map(m);
    if (n.has(time)) n.delete(time); else if (n.size < room) n.set(time, thumb ?? '');
    return n;
  });

  const grabHere = useCallback(async () => {
    if (!engine) return;
    const time = Math.round(t * 1000) / 1000;
    const c = document.createElement('canvas');
    let url = '';
    if (engine.kind === 'native' && player.current) {
      c.width = 320; c.height = Math.round(320 * engine.height / engine.width);
      c.getContext('2d')!.drawImage(player.current, 0, 0, c.width, c.height);
      url = c.toDataURL('image/jpeg', 0.7);
    } else url = preview ?? '';
    setPicks((m) => (m.has(time) || m.size >= room ? m : new Map(m).set(time, url)));
  }, [engine, t, preview, room]);

  // Keyboard: ←/→ one frame, shift for a second, space play/pause, G grab.
  useEffect(() => {
    if (!engine) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return;
      const f = 1 / engine.fps;
      if (e.key === 'ArrowRight') { e.preventDefault(); void go(t + (e.shiftKey ? 1 : f)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); void go(t - (e.shiftKey ? 1 : f)); }
      else if (e.key === 'g' || e.key === 'G') { e.preventDefault(); void grabHere(); }
      else if (e.key === ' ' && engine.kind === 'native' && player.current) { e.preventDefault(); if (player.current.paused) void player.current.play(); else player.current.pause(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, t, go, grabHere]);

  const addToPack = async () => {
    if (!engine || !source) return;
    const times = [...picks.keys()].sort((a, b) => a - b);
    const files: File[] = [];
    const base = source.name.replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '_').slice(0, 40) || 'frame';
    for (let i = 0; i < times.length; i++) {
      setBusy(`Grabbing full-resolution frame ${i + 1} of ${times.length}…`);
      try {
        const b = await engine.grab(times[i]!);
        const tc = timecode(times[i]!, engine.fps).split(':');
        files.push(new File([b], `${base}_${tc[0]}-${tc[1]}-${tc[2]}.jpg`, { type: 'image/jpeg' }));
      } catch (e) { setError(`Frame at ${timecode(times[i]!, engine.fps)}: ${e instanceof Error ? e.message : e}`); }
    }
    setBusy('');
    if (files.length) { onAdd(files, source.note); setPicks(new Map()); }
  };

  if (!engine) {
    return (
      <div className="stack">
        <div className="add-split">
          <div className="drop" role="button" tabIndex={0} onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) { openFile(f); return; }
              const u = findYouTube(e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
              if (u) { setYt(u); void openYt(u); } else setError('Drop a video file, or paste a YouTube link in the box.');
            }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}>
            <b>Drop a video file</b>
            <span>MP4, MOV, MKV, AVI, WMV, MPEG, ProRes, MXF… almost any format. It stays on your computer.</span>
            <input ref={input} type="file" accept={VIDEO_ACCEPT} hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <form className="drop" style={{ cursor: 'default' }} onSubmit={(e) => { e.preventDefault(); void openYt(); }}>
            <b>Or a YouTube link</b>
            <span>We pick the highest quality stream your browser can play.</span>
            <div className="row" style={{ width: '100%', flexWrap: 'nowrap' }}>
              <input value={yt} onChange={(e) => setYt(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" aria-label="YouTube link"
                inputMode="url" autoComplete="off" spellCheck={false}
                onPaste={(e) => { const u = findYouTube(e.clipboardData.getData('text')); if (u) { e.preventDefault(); setYt(u); void openYt(u); } }} />
              <button type="submit" className="btn" disabled={!yt.trim() || Boolean(status)}>{status ? 'Opening…' : 'Open'}</button>
            </div>
          </form>
        </div>
        {status ? <div className="notice" role="status">{status}</div> : null}
        {error ? <div className="notice notice-bad" role="alert">{error}</div> : null}
        {dl ? <DownloadHelp id={dl} /> : null}
      </div>
    );
  }

  const shown = cutsOnly ? samples.filter((s) => s.cut) : samples;
  const cuts = samples.filter((s) => s.cut).length;

  return (
    <div className="stack fg">
      <div className="row between">
        <div className="row">
          <b className="fg-name">{source?.name}</b>
          <span className="tech dim">{engine.width}×{engine.height} · {engine.fps} fps · {timecode(engine.duration, engine.fps).slice(0, 8)}</span>
          <span className="chip">{engine.kind === 'native' ? 'Browser decoder' : 'Compatibility decoder'}</span>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>Change video</button>
      </div>

      <div className="fg-stage">
        {engine.kind === 'native'
          ? <video ref={player} src={source?.src} muted playsInline crossOrigin="anonymous" preload="auto" onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />
          // eslint-disable-next-line @next/next/no-img-element
          : preview ? <img src={preview} alt="" /> : <span className="dim">Reading frame…</span>}
      </div>

      <div className="row fg-transport">
        <button type="button" className="btn btn-sm" onClick={() => go(t - 1)} title="Back 1 s (Shift+←)">−1s</button>
        <button type="button" className="btn btn-sm" onClick={() => go(t - 1 / engine.fps)} title="Previous frame (←)">◀ frame</button>
        {engine.kind === 'native' ? <button type="button" className="btn btn-sm" onClick={() => { const p = player.current; if (p) { if (p.paused) void p.play(); else p.pause(); } }} title="Play/pause (Space)">Play / pause</button> : null}
        <button type="button" className="btn btn-sm" onClick={() => go(t + 1 / engine.fps)} title="Next frame (→)">frame ▶</button>
        <button type="button" className="btn btn-sm" onClick={() => go(t + 1)} title="Forward 1 s (Shift+→)">+1s</button>
        <span className="tech fg-tc">{timecode(t, engine.fps)}</span>
        <button type="button" className="btn btn-sm" style={{ marginLeft: 'auto' }} onClick={grabHere} disabled={picks.size >= room}>Pick this frame (G)</button>
      </div>
      <div className="fg-scrub">
        <input type="range" min={0} max={engine.duration || 0} step={1 / engine.fps} value={t} onChange={(e) => void go(Number(e.target.value))} aria-label="Scrub" />
        {[...picks.keys()].map((p) => <i key={p} style={{ left: `${(p / (engine.duration || 1)) * 100}%` }} />)}
      </div>

      <div className="row between">
        <div className="row">
          <h2>Contact sheet</h2>
          <span className="dim small">{samples.length} frames read · {cuts} shots found</span>
        </div>
        <div className="row">
          <label className="check"><input type="checkbox" checked={cutsOnly} onChange={(e) => setCutsOnly(e.target.checked)} />First frame of each shot only</label>
          <select value={every} onChange={(e) => setEvery(Number(e.target.value))} style={{ width: 'auto' }} aria-label="Spacing">
            {EVERY.map((s) => <option key={s} value={s}>{s ? `Every ${s} s` : 'Spacing: auto'}</option>)}
          </select>
          <button type="button" className="btn btn-sm" onClick={() => setPicks((m) => { const n = new Map(m); for (const s of shown) if (n.size < room) n.set(s.t, s.url); return n; })}>Pick all shown</button>
        </div>
      </div>
      <div className="fg-sheet">
        {shown.map((s) => (
          <button type="button" key={s.t} className={`fg-cell ${picks.has(s.t) ? 'on' : ''} ${s.cut ? 'cut' : ''}`}
            onClick={(e) => { if (e.shiftKey || e.metaKey) toggle(s.t, s.url); else void go(s.t); }}
            onDoubleClick={() => toggle(s.t, s.url)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.url} alt="" loading="lazy" />
            <span className="tech">{timecode(s.t, engine.fps).slice(0, 8)}</span>
            <i role="checkbox" aria-checked={picks.has(s.t)} aria-label="Pick" onClick={(e) => { e.stopPropagation(); toggle(s.t, s.url); }} />
          </button>
        ))}
      </div>
      <p className="dim small">Click a frame to look at it, tick it (or double-click) to pick it. Fine-tune with ← → in the player, then press G.</p>

      {error ? <div className="notice notice-bad" role="alert">{error}</div> : null}
      <div className="fg-picks">
        <div className="fg-pickstrip">
          {[...picks.entries()].sort((a, b) => a[0] - b[0]).map(([time, url]) => (
            <span key={time} className="fg-pick" title={timecode(time, engine.fps)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {url ? <img src={url} alt="" /> : null}
              <button type="button" className="btn-x" onClick={() => toggle(time)} aria-label="Remove">×</button>
            </span>
          ))}
          {!picks.size ? <span className="dim small">No frames picked yet.</span> : null}
        </div>
        <span className="dim small">{busy || `${picks.size} picked${room < 100 ? ` · room for ${room}` : ''}`}</span>
        <button type="button" className="btn btn-primary" disabled={!picks.size || Boolean(busy)} onClick={addToPack}>Add {picks.size || ''} to the pack</button>
      </div>
    </div>
  );
}

/**
 * When YouTube won't hand the video to our server, the person downloads it
 * on their own machine with yt-dlp and drops the file in the box above.
 */
function DownloadHelp({ id }: { id: string }) {
  const cmd = `yt-dlp -f "bv*[ext=mp4]/bv*" -o "%(title)s.%(ext)s" "https://youtu.be/${id}"`;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the field is selectable */ }
  };
  return (
    <div className="dlhelp">
      <b>Download it on your computer, then drop the file above</b>
      <p className="dim small">
        With <a href="https://github.com/yt-dlp/yt-dlp#installation" target="_blank" rel="noreferrer">yt-dlp</a> (on a Mac: <code>brew install yt-dlp</code>), this saves the best-quality video, without sound, in the folder you run it from:
      </p>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input readOnly value={cmd} aria-label="Download command" className="tech" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="dim small">Only download what you have the right to use. See the <a href="/guidelines">guidelines</a>.</p>
    </div>
  );
}
