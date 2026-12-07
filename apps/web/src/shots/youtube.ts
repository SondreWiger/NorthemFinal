import 'server-only';
import { Innertube } from 'youtubei.js';

/**
 * YouTube for the frame generator. We never store or re-host the video: the
 * browser plays the video-only stream through /api/stillroom/yt/stream so the frames
 * can be read into a canvas (a cross-origin video would taint it), and the
 * person picks single frames from it.
 *
 * Stream URLs from YouTube are tied to the IP that asked for them, and a
 * serverless deployment can answer from many machines. So the browser only
 * ever gets a video id and an itag, and each server instance resolves (and
 * caches) its own URL.
 */

export type YtFormat = { itag: number; mime: string; width: number; height: number; fps: number; bitrate: number; size: number | null; hdr: boolean; label: string };
export type YtInfo = { id: string; title: string; channel: string; duration: number; thumb: string | null; formats: YtFormat[] };

// Clients that tend to hand out playable URLs without a proof-of-origin token.
// YouTube changes this often, so we try them in turn.
const CLIENTS = ['ANDROID_VR', 'TV', 'IOS', 'WEB_EMBEDDED', 'WEB'] as const;

let tube: Promise<Innertube> | null = null;
function yt() {
  tube ??= Innertube.create({ retrieve_player: true, generate_session_locally: true }).catch((e) => { tube = null; throw e; });
  return tube;
}

/** Accepts a full URL (watch, youtu.be, shorts, embed, live) or a bare 11-character id. */
export function videoId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1, 12).match(/^[\w-]{11}$/)?.[0] ?? null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);
      return m?.[1] ?? null;
    }
  } catch { /* not a URL */ }
  return null;
}

type Resolved = { info: YtInfo; urls: Map<number, string>; expires: number };
const cache = new Map<string, Resolved>();

export class YtError extends Error {}

/** Every video-only stream of a video, best first, with URLs kept on the server. */
export async function resolve(id: string, fresh = false): Promise<Resolved> {
  const hit = cache.get(id);
  if (hit && !fresh && hit.expires > Date.now() + 60_000) return hit;
  const tube = await yt();
  let reason = 'YouTube did not return a playable stream.';
  for (const client of CLIENTS) {
    try {
      const info = await tube.getBasicInfo(id, { client });
      const status = info.playability_status?.status;
      if (status && status !== 'OK') { reason = info.playability_status?.reason || `YouTube says: ${status.toLowerCase().replace(/_/g, ' ')}`; continue; }
      const formats = (info.streaming_data?.adaptive_formats ?? []).filter((f) => f.has_video && !f.has_audio && f.width && f.height);
      if (!formats.length) continue;
      const urls = new Map<number, string>();
      const list: YtFormat[] = [];
      for (const f of formats) {
        let url: string | undefined;
        try { url = await f.decipher(tube.session.player); } catch { url = f.url; }
        if (!url) continue;
        const transfer = f.color_info?.transfer_characteristics ?? '';
        urls.set(f.itag, url);
        list.push({
          itag: f.itag, mime: f.mime_type, width: f.width!, height: f.height!, fps: f.fps ?? 0, bitrate: f.bitrate,
          size: f.content_length ?? null, hdr: /2084|HLG|ARIB/i.test(transfer), label: f.quality_label ?? `${f.height}p`,
        });
      }
      if (!list.length) continue;
      list.sort((a, b) => b.height - a.height || Number(a.hdr) - Number(b.hdr) || b.fps - a.fps || b.bitrate - a.bitrate);
      const b = info.basic_info;
      const expires = info.streaming_data?.expires?.getTime() ?? Date.now() + 5 * 3600_000;
      const resolved: Resolved = {
        info: { id, title: b.title ?? 'YouTube video', channel: b.author ?? '', duration: b.duration ?? 0, thumb: b.thumbnail?.[0]?.url ?? null, formats: list },
        urls, expires,
      };
      cache.set(id, resolved);
      if (cache.size > 200) cache.delete(cache.keys().next().value!);
      return resolved;
    } catch (e) {
      reason = e instanceof Error ? e.message : String(e);
    }
  }
  throw new YtError(reason);
}
