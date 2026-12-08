'use client';
/**
 * Reading frames out of a video, in the browser. Two engines behind one shape:
 *
 * - native: a <video> element. Fast, frame-accurate seeking, plays anything
 *   the browser can (MP4/H.264, WebM/VP9/AV1, MOV/HEVC on Safari and Macs…),
 *   and the YouTube streams.
 * - ffmpeg: ffmpeg compiled to WebAssembly, for everything else (MKV with odd
 *   codecs, AVI, WMV, FLV, MPEG-2, ProRes, DV, MXF…). The file is mounted, not
 *   copied, so size is no problem; it is slower, so the contact sheet only
 *   decodes keyframes.
 *
 * Nothing is uploaded: only the frames the person picks leave the browser.
 */
import type { FFmpeg } from '@ffmpeg/ffmpeg';

export type Thumb = { t: number; url: string; sig: Float32Array };

export interface Engine {
  kind: 'native' | 'ffmpeg';
  duration: number; width: number; height: number; fps: number;
  /** Small frames for the contact sheet, delivered as they are read. */
  sample(times: number[] | null, every: number, onThumb: (th: Thumb) => void, signal: AbortSignal): Promise<void>;
  /** One full-resolution frame as a JPEG. */
  grab(t: number, opts?: { preview?: boolean }): Promise<Blob>;
  close(): void;
}

/** Still formats we take: what browsers read, plus what ffmpeg can turn into a picture. */
export const IMAGE_ACCEPT = ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif', '.jxl', '.tif', '.tiff', '.dpx', '.exr', '.bmp', '.tga', '.psd', '.hdr', '.ppm', '.pgm', '.pcx', '.sgi', '.jp2', '.j2k', '.qoi'].join(',');
export function looksLikeImage(f: File) {
  if (f.type.startsWith('image/')) return true;
  const ext = f.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
  return IMAGE_ACCEPT.split(',').includes(ext);
}

export const VIDEO_ACCEPT = [
  'video/*', '.mkv', '.mk3d', '.webm', '.mp4', '.m4v', '.mov', '.qt', '.avi', '.divx', '.xvid', '.wmv', '.asf', '.flv', '.f4v', '.swf',
  '.mpg', '.mpeg', '.mpe', '.m1v', '.m2v', '.mp2', '.vob', '.ts', '.mts', '.m2ts', '.tsv', '.3gp', '.3g2', '.ogv', '.ogg', '.ogm',
  '.mxf', '.dv', '.dif', '.rm', '.rmvb', '.nut', '.y4m', '.ivf', '.h264', '.264', '.h265', '.265', '.hevc', '.avc', '.gif', '.apng', '.amv', '.mj2', '.nsv', '.roq', '.yuv',
].join(',');

/** Is this file worth trying? Browsers often leave `type` empty for odd containers. */
export function looksLikeVideo(f: File) {
  if (f.type.startsWith('video/') || f.type === 'image/gif' || f.type === 'application/mxf') return true;
  const ext = f.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
  return VIDEO_ACCEPT.split(',').includes(ext);
}

const THUMB_W = 320;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** A tiny colour signature of a frame, to spot cuts between neighbouring samples. */
function signature(src: CanvasImageSource, w: number, h: number): Float32Array {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 9;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, w, h, 0, 0, 16, 9);
  const d = g.getImageData(0, 0, 16, 9).data;
  // 144 cells of RGB, then a 4x4x4 colour histogram.
  const out = new Float32Array(144 * 3 + 64);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i]!, gg = d[i + 1]!, b = d[i + 2]!;
    out[p * 3] = r / 255; out[p * 3 + 1] = gg / 255; out[p * 3 + 2] = b / 255;
    out[432 + ((r >> 6) << 4 | (gg >> 6) << 2 | (b >> 6))]! += 1 / 144;
  }
  return out;
}

/** 0 = same picture, 1 = nothing in common. */
export function difference(a: Float32Array, b: Float32Array) {
  let px = 0;
  for (let i = 0; i < 432; i++) px += Math.abs(a[i]! - b[i]!);
  let hist = 0;
  for (let i = 432; i < 496; i++) hist += Math.abs(a[i]! - b[i]!);
  return Math.max(px / 432 * 2.2, hist / 2);
}

export const CUT = 0.32;

function canvasBlob(c: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode the frame'))), 'image/jpeg', quality));
}

function evenly(duration: number, every: number) {
  const out: number[] = [];
  // Skip the very first frame (usually black) and stay clear of the end.
  for (let t = Math.min(every / 2, 0.5); t < duration - 0.05; t += every) out.push(Math.round(t * 1000) / 1000);
  return out;
}

// ---------------------------------------------------------------------------
// Native <video>
// ---------------------------------------------------------------------------

function once(el: HTMLMediaElement, ok: string, ms: number) {
  return new Promise<void>((res, rej) => {
    const timer = setTimeout(() => { done(); rej(new Error('timeout')); }, ms);
    const good = () => { done(); res(); };
    const bad = () => { done(); rej(el.error ?? new Error('error')); };
    function done() { clearTimeout(timer); el.removeEventListener(ok, good); el.removeEventListener('error', bad); }
    el.addEventListener(ok, good); el.addEventListener('error', bad);
  });
}

export async function seek(v: HTMLVideoElement, t: number) {
  const target = Math.max(0, Math.min(t, (v.duration || t) - 0.001));
  if (Math.abs(v.currentTime - target) < 1e-4 && v.readyState >= 2) return;
  const p = once(v, 'seeked', 20000);
  v.currentTime = target;
  await p;
  // Chrome can report `seeked` a moment before the new frame is decoded.
  if ('requestVideoFrameCallback' in v && v.readyState < 2) await new Promise<void>((r) => { v.requestVideoFrameCallback(() => r()); setTimeout(r, 250); });
}

function hiddenVideo(src: string) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
  v.src = src;
  return v;
}

/** Opens `src` in a <video>. Throws if the browser can't decode its picture. */
export async function openNative(src: string, opts: { lowSrc?: string; fps?: number } = {}): Promise<Engine> {
  const full = hiddenVideo(src);
  await once(full, 'loadedmetadata', 15000);
  if (!full.videoWidth || !full.videoHeight) throw new Error('no picture');
  // Make sure a frame actually decodes (the container may load while the codec doesn't).
  await seek(full, Math.min(1, full.duration / 2 || 0));
  const probe = document.createElement('canvas');
  probe.width = 8; probe.height = 8;
  probe.getContext('2d')!.drawImage(full, 0, 0, 8, 8);
  const low = opts.lowSrc ? hiddenVideo(opts.lowSrc) : full;
  if (low !== full) await once(low, 'loadedmetadata', 15000).catch(() => undefined);
  const fps = opts.fps || (await measureFps(full)) || 24;
  const duration = Number.isFinite(full.duration) ? full.duration : 0;
  let busy: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>) => { const p = busy.then(fn, fn); busy = p.catch(() => undefined); return p; };

  return {
    kind: 'native', duration, width: full.videoWidth, height: full.videoHeight, fps,
    async sample(times, every, onThumb, signal) {
      const src = low.videoWidth ? low : full;
      const list = times ?? evenly(duration, every);
      const c = document.createElement('canvas');
      for (const t of list) {
        if (signal.aborted) return;
        await serial(async () => {
          await seek(src, t);
          const w = THUMB_W, h = Math.round(THUMB_W * src.videoHeight / src.videoWidth);
          c.width = w; c.height = h;
          c.getContext('2d')!.drawImage(src, 0, 0, w, h);
          const blob = await canvasBlob(c, 0.72);
          onThumb({ t, url: URL.createObjectURL(blob), sig: signature(c, w, h) });
        });
      }
    },
    grab(t) {
      return serial(async () => {
        await seek(full, t);
        const c = document.createElement('canvas');
        c.width = full.videoWidth; c.height = full.videoHeight;
        c.getContext('2d')!.drawImage(full, 0, 0);
        return canvasBlob(c, 0.95);
      });
    },
    close() {
      for (const v of new Set([full, low])) { v.removeAttribute('src'); v.load(); }
    },
  };
}

/** Frame rate from the gaps between presented frames, when the browser tells us. */
async function measureFps(v: HTMLVideoElement): Promise<number | null> {
  if (!('requestVideoFrameCallback' in v)) return null;
  const times: number[] = [];
  const start = v.currentTime;
  try {
    await new Promise<void>((res) => {
      const stop = setTimeout(res, 1500);
      const tick = (_: number, m: VideoFrameCallbackMetadata) => {
        times.push(m.mediaTime);
        if (times.length >= 12) { clearTimeout(stop); res(); } else v.requestVideoFrameCallback(tick);
      };
      v.requestVideoFrameCallback(tick);
      v.playbackRate = 1;
      v.play().catch(() => res());
    });
  } finally { v.pause(); }
  await seek(v, start).catch(() => undefined);
  const gaps = times.slice(1).map((t, i) => t - times[i]!).filter((d) => d > 0.004 && d < 0.2).sort((a, b) => a - b);
  if (gaps.length < 4) return null;
  const fps = 1 / gaps[Math.floor(gaps.length / 2)]!;
  // Snap to the usual rates.
  const usual = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120];
  const near = usual.reduce((a, b) => (Math.abs(b - fps) < Math.abs(a - fps) ? b : a));
  return Math.abs(near - fps) / near < 0.03 ? near : Math.round(fps * 100) / 100;
}

// ---------------------------------------------------------------------------
// ffmpeg.wasm
// ---------------------------------------------------------------------------

const CORE = '0.12.10';
const FF_BASE = '/stillroom/ffmpeg/';
const CDNS = [`https://cdn.jsdelivr.net/npm/@ffmpeg/core@${CORE}/dist/esm`, `https://unpkg.com/@ffmpeg/core@${CORE}/dist/esm`];
let loading: Promise<FFmpeg> | null = null;

async function loadFFmpeg(onStatus?: (s: string) => void): Promise<FFmpeg> {
  loading ??= (async () => {
    // Served as plain files from /public: bundlers choke on ffmpeg.wasm's worker.
    const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
      import(/* turbopackIgnore: true */ /* webpackIgnore: true */ FF_BASE + 'ff/index.js') as Promise<typeof import('@ffmpeg/ffmpeg')>,
      import(/* turbopackIgnore: true */ /* webpackIgnore: true */ FF_BASE + 'util/index.js') as Promise<typeof import('@ffmpeg/util')>,
    ]);
    let last: unknown;
    for (const base of CDNS) {
      try {
        onStatus?.('Loading the video decoder (about 30 MB, once)…');
        const ff = new FFmpeg();
        await ff.load({
          coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'),
        });
        return ff;
      } catch (e) { last = e; }
    }
    throw last instanceof Error ? last : new Error('Could not load the video decoder.');
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

const hms = (t: number) => t.toFixed(3);

export async function openFFmpeg(file: File, onStatus?: (s: string) => void): Promise<Engine> {
  const ff = await loadFFmpeg(onStatus);
  onStatus?.('Reading the file…');
  const WORKERFS = 'WORKERFS' as import('@ffmpeg/ffmpeg').FFFSType;
  const dir = `/in${Math.random().toString(36).slice(2, 8)}`;
  await ff.createDir(dir);
  await ff.mount(WORKERFS, { files: [file] }, dir);
  const path = `${dir}/${file.name}`;

  let log: string[] = [];
  const onLog = ({ message }: { message: string }) => { log.push(message); };
  ff.on('log', onLog);
  const run = async (args: string[], signal?: AbortSignal) => {
    log = [];
    const code = await ff.exec(['-hide_banner', '-nostdin', ...args], -1, { signal });
    return { code, log: log.join('\n') };
  };
  let busy: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>) => { const p = busy.then(fn, fn); busy = p.catch(() => undefined); return p; };

  const probe = (await run(['-i', path])).log;
  const dm = probe.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = dm ? Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]) : 0;
  const vs = probe.split('\n').find((l) => /Stream #.*Video:/.test(l)) ?? '';
  if (!vs) { ff.off('log', onLog); await ff.unmount(dir).catch(() => undefined); throw new Error('No video picture found in this file.'); }
  const size = vs.match(/[, ](\d{2,5})x(\d{2,5})[, \[]/);
  const fpsm = vs.match(/([\d.]+) fps/) ?? vs.match(/([\d.]+) tbr/);
  // A still image (one frame) still works: duration 0, one sample.
  const width = size ? Number(size[1]) : 0, height = size ? Number(size[2]) : 0;
  const fps = fpsm ? Number(fpsm[1]) : 24;

  const readJpeg = async (name: string) => {
    const data = await ff.readFile(name);
    await ff.deleteFile(name).catch(() => undefined);
    return new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
  };

  const engine: Engine = {
    kind: 'ffmpeg', duration, width, height, fps,
    async sample(times, every, onThumb, signal) {
      if (times) {
        for (const t of times) {
          if (signal.aborted) return;
          const b = await engine.grab(t, { preview: true });
          onThumb(await thumbFromBlob(b, t));
        }
        return;
      }
      // Keyframes only, in windows, so the sheet fills in as it goes.
      const win = Math.max(every * 24, 60);
      for (let a = 0; a < Math.max(duration, 0.001); a += win) {
        if (signal.aborted) return;
        const out = `/s${Math.random().toString(36).slice(2, 8)}`;
        const res = await serial(async () => {
          await ff.createDir(out);
          const r = await run([
            '-skip_frame', 'nokey', '-ss', hms(a), '-i', path, '-t', hms(win), '-an', '-sn', '-dn',
            '-vf', `select='isnan(prev_selected_t)+gte(t-prev_selected_t\\,${every})',showinfo,scale=${THUMB_W}:-2,format=yuvj420p`,
            '-fps_mode', 'vfr', '-q:v', '6', `${out}/%05d.jpg`,
          ]);
          const names = (await ff.listDir(out)).filter((n) => !n.isDir).map((n) => n.name).sort();
          const blobs: Blob[] = [];
          for (const n of names) blobs.push(await readJpeg(`${out}/${n}`));
          await ff.deleteDir(out).catch(() => undefined);
          return { log: r.log, blobs };
        });
        const pts = [...res.log.matchAll(/pts_time:\s*(-?[\d.]+)/g)].map((m) => Number(m[1]));
        for (let i = 0; i < res.blobs.length; i++) {
          if (signal.aborted) return;
          const t = Math.round((a + Math.max(0, pts[i] ?? i * every)) * 1000) / 1000;
          onThumb(await thumbFromBlob(res.blobs[i]!, t));
        }
      }
    },
    grab(t, opts) {
      return serial(async () => {
        const name = `/g${Math.random().toString(36).slice(2, 8)}.jpg`;
        const vf = opts?.preview ? `scale='min(1280,iw)':-2,format=yuvj420p` : 'format=yuvj420p';
        const r = await run(['-ss', hms(Math.max(0, t)), '-i', path, '-an', '-sn', '-dn', '-frames:v', '1', '-vf', vf, '-q:v', opts?.preview ? '4' : '2', '-update', '1', name]);
        try { return await readJpeg(name); } catch { throw new Error(r.log.split('\n').filter(Boolean).slice(-1)[0] || 'Could not read this frame.'); }
      });
    },
    close() {
      ff.off('log', onLog);
      void serial(() => ff.unmount(dir).then(() => ff.deleteDir(dir)).catch(() => undefined));
    },
  };
  return engine;
}

/** One picture from any image (or video) file ffmpeg can read: TIFF, DPX, EXR, PSD, TGA, BMP… as PNG. */
export async function decodeImage(file: File): Promise<Blob> {
  const ff = await loadFFmpeg();
  const dir = `/im${Math.random().toString(36).slice(2, 8)}`;
  const out = `${dir}.png`;
  await ff.createDir(dir);
  await ff.mount('WORKERFS' as import('@ffmpeg/ffmpeg').FFFSType, { files: [file] }, dir);
  try {
    await ff.exec(['-hide_banner', '-nostdin', '-i', `${dir}/${file.name}`, '-frames:v', '1', '-update', '1', '-pix_fmt', 'rgba', out]);
    const data = await ff.readFile(out);
    await ff.deleteFile(out).catch(() => undefined);
    return new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/png' });
  } catch {
    throw new Error('Can’t read this file. Export it as JPEG, PNG or TIFF.');
  } finally {
    await ff.unmount(dir).catch(() => undefined);
    await ff.deleteDir(dir).catch(() => undefined);
  }
}

async function thumbFromBlob(b: Blob, t: number): Promise<Thumb> {
  const bmp = await createImageBitmap(b);
  const w = THUMB_W, h = Math.round(THUMB_W * bmp.height / bmp.width);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const small = await canvasBlob(c, 0.72);
  return { t, url: URL.createObjectURL(small), sig: signature(c, w, h) };
}

/** 4012.5 s at 24 fps → "01:06:52:12". */
export function timecode(t: number, fps: number) {
  const f = Math.round(t * fps);
  const r = Math.round(fps);
  const s = Math.floor(f / fps);
  const ff = Math.max(0, Math.min(r - 1, Math.round((t - s) * fps)));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(ff)}`;
}
const pad = (n: number) => String(n).padStart(2, '0');
