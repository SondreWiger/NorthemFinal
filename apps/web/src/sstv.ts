// Spoke Society TV: the channel's links and its latest videos.
// Videos come from YouTube's public channel feed (no API key), so the site
// updates itself when a new edit goes up. Without a channel id the page shows
// clearly marked empty slots instead of invented videos.

export const SSTV = {
  name: 'Spoke Society TV',
  short: 'SSTV',
  // The channel we are moving to: Subscribe buttons and the main YouTube link.
  // Channel ids are public; env vars override them (see .env.example).
  youtubeUrl: process.env.SSTV_YOUTUBE_URL?.trim() || 'https://www.youtube.com/@SPOKESOCIETYTV',
  channelId: process.env.SSTV_YOUTUBE_CHANNEL_ID?.trim() || 'UCAM8MvVGJKbGnWUQ0KBIdHQ',
  // The channel we are moving away from (Riders Unite): its videos still show, marked "Old channel".
  // Set SSTV_YOUTUBE_OLD_CHANNEL_ID to "off" to drop it.
  oldYoutubeUrl: process.env.SSTV_YOUTUBE_OLD_CHANNEL_ID?.trim() === 'off' ? null : process.env.SSTV_YOUTUBE_OLD_URL?.trim() || 'https://www.youtube.com/@RidersUnites',
  oldChannelId: process.env.SSTV_YOUTUBE_OLD_CHANNEL_ID?.trim() === 'off' ? null : process.env.SSTV_YOUTUBE_OLD_CHANNEL_ID?.trim() || 'UClGzR6hmJYM4o4fD0RiAh_Q',
};

export interface SstvVideo { id: string; title: string; published: string; url: string; thumb: string; old: boolean }

const decode = (s: string) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");

/** Drop the hashtag tail YouTube Shorts titles often carry ("Jump line #bikelife #trysil"). */
function cleanTitle(t: string): string {
  const cut = t.replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u, '').replace(/\s*[-|]\s*$/, '').trim();
  return cut || t.trim();
}

async function feed(channelId: string, old: boolean): Promise<SstvVideo[]> {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(4000) } as RequestInit);
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, e]) => {
      const id = e!.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
      if (!id) return [];
      return [{
        id, old,
        title: cleanTitle(decode(e!.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')),
        published: e!.match(/<published>([^<]+)<\/published>/)?.[1] ?? '',
        url: `https://www.youtube.com/watch?v=${id}`,
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      }];
    });
  } catch {
    return [];
  }
}

/**
 * The newest videos from both channels, newest first (YouTube's feed holds the
 * latest 15 per channel). Empty when no channel is set or YouTube is unreachable.
 */
export async function getSstvVideos(limit = 9): Promise<SstvVideo[]> {
  const lists = await Promise.all([
    SSTV.channelId ? feed(SSTV.channelId, false) : [],
    SSTV.oldChannelId ? feed(SSTV.oldChannelId, true) : [],
  ]);
  const seen = new Set<string>();
  return lists.flat()
    .sort((a, b) => b.published.localeCompare(a.published))
    .filter((v) => (seen.has(v.id) ? false : (seen.add(v.id), true)))
    .slice(0, limit);
}

/** Subscribe link: the channel with YouTube's subscribe prompt, or null until the channel is set. */
export function subscribeUrl(): string | null {
  if (SSTV.channelId) return `https://www.youtube.com/channel/${SSTV.channelId}?sub_confirmation=1`;
  if (SSTV.youtubeUrl) return `${SSTV.youtubeUrl.replace(/\/$/, '')}?sub_confirmation=1`;
  return null;
}

export type Sport = 'mtb' | 'ski' | 'board';
export const SPORTS: { key: Sport; n: string; name: string; line: string; what: string[] }[] = [
  { key: 'mtb', n: '01', name: 'MTB', line: 'Downhill, enduro and jump lines, filmed with a follow cam on the trail and fixed angles on the features.', what: ['Downhill', 'Enduro', 'Jumps', 'Street'] },
  { key: 'ski', n: '02', name: 'Ski', line: 'Big mountain lines, park and backcountry days, from the skin track to the last turn.', what: ['Big mountain', 'Park', 'Backcountry', 'Touring'] },
  { key: 'board', n: '03', name: 'Snowboard', line: 'Park, powder and street rails through the winter, shot close and edited tight.', what: ['Park', 'Powder', 'Street', 'Splitboard'] },
];

/** Which sport a person or project belongs to, read from free text ("MTB, downhill", genres). */
export function sportOf(...texts: (string | null | undefined)[]): Sport | null {
  const t = texts.filter(Boolean).join(' ').toLowerCase();
  if (/snowboard|\bboard|splitboard/.test(t)) return 'board';
  if (/\bski|freeride|telemark/.test(t)) return 'ski';
  if (/mtb|bike|downhill|enduro|dirt ?jump|trail/.test(t)) return 'mtb';
  return null;
}

export const sportName = (s: Sport | null) => SPORTS.find((x) => x.key === s)?.name ?? null;

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}

/** A YouTube video id from any YouTube URL, or null. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m?.[1] ?? null;
}
