// Spoke Society TV: the channel's links and its latest videos.
// Videos come from YouTube's public channel feed (no API key), so the site
// updates itself when a new edit goes up. Without a channel id the page shows
// clearly marked empty slots instead of invented videos.

export const SSTV = {
  name: 'Spoke Society TV',
  short: 'SSTV',
  youtubeUrl: process.env.SSTV_YOUTUBE_URL?.trim() || null,
  channelId: process.env.SSTV_YOUTUBE_CHANNEL_ID?.trim() || null,
};

export interface SstvVideo { id: string; title: string; published: string; url: string; thumb: string }

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");

/** The newest videos on the channel, newest first. Empty when there is no channel id or YouTube is unreachable. */
export async function getSstvVideos(limit = 9): Promise<SstvVideo[]> {
  if (!SSTV.channelId) return [];
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(SSTV.channelId)}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) } as RequestInit);
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, limit).flatMap(([, e]) => {
      const id = e!.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
      if (!id) return [];
      return [{
        id,
        title: decode(e!.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
        published: e!.match(/<published>([^<]+)<\/published>/)?.[1] ?? '',
        url: `https://www.youtube.com/watch?v=${id}`,
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      }];
    });
  } catch {
    return [];
  }
}

/** Subscribe link: the channel with YouTube's subscribe prompt, or null until the channel is set. */
export function subscribeUrl(): string | null {
  if (SSTV.channelId) return `https://www.youtube.com/channel/${SSTV.channelId}?sub_confirmation=1`;
  if (SSTV.youtubeUrl) return `${SSTV.youtubeUrl.replace(/\/$/, '')}?sub_confirmation=1`;
  return null;
}
