import 'server-only';
import { Innertube } from 'youtubei.js';
import { fetch as proxyFetch, ProxyAgent } from 'undici';
export { videoId } from '@/shots/yt-link';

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

/*
 * YouTube answers big cloud networks (Vercel included) with "Sign in to
 * confirm you're not a bot". Two optional settings on the server get past it:
 *
 * - YOUTUBE_PROXY: an http(s) proxy URL, ideally a residential one. Every
 *   YouTube request, the video bytes included, goes through it.
 * - YOUTUBE_COOKIE: the Cookie header of a signed-in spare YouTube account.
 *   Requests are made as that account, which YouTube may flag.
 *
 * Both can be set together. Neither is needed for local use.
 */
const COOKIE = process.env.YOUTUBE_COOKIE?.trim() || undefined;
const PROXY = process.env.YOUTUBE_PROXY?.trim() || undefined;

/** Which way round the block is switched on, for the error message. */
export const ytAccess = { cookie: Boolean(COOKIE), proxy: Boolean(PROXY) };

let agent: ProxyAgent | null = null;
/** fetch for every YouTube request: through YOUTUBE_PROXY when it is set. */
export const ytFetch: typeof fetch = PROXY
  ? (input, init) => {
      agent ??= new ProxyAgent(PROXY);
      const req = input instanceof Request ? input : null;
      const method = init?.method ?? req?.method ?? 'GET';
      const body = init?.body ?? (req && method !== 'GET' && method !== 'HEAD' ? req.body : undefined);
      return proxyFetch(req ? req.url : String(input), {
        method, body: body as never, headers: (init?.headers ?? req?.headers) as never,
        redirect: init?.redirect ?? req?.redirect, signal: init?.signal ?? req?.signal,
        dispatcher: agent, ...(body ? { duplex: 'half' } : {}),
      } as never) as unknown as Promise<Response>;
    }
  : (input, init) => fetch(input, init);

// Clients that tend to hand out playable URLs without a proof-of-origin token.
// YouTube changes this often, so we try them in turn. Signed in, only the
// clients that accept cookies count (the Android VR and iOS ones do not).
const CLIENTS = COOKIE
  ? (['TV', 'WEB_EMBEDDED', 'MWEB', 'WEB'] as const)
  : (['ANDROID_VR', 'TV', 'IOS', 'WEB_EMBEDDED', 'WEB'] as const);

let tube: Promise<Innertube> | null = null;
function yt() {
  tube ??= Innertube.create({
    retrieve_player: true,
    // A signed-in session needs YouTube's own visitor data, not a local one.
    generate_session_locally: !COOKIE,
    cookie: COOKIE,
    fetch: ytFetch,
  }).catch((e) => { tube = null; throw e; });
  return tube;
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
