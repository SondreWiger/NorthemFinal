import { NextResponse, type NextRequest } from 'next/server';
import { resolve, ytFetch } from '@/shots/youtube';
import { signedIn } from '@/shots/route-auth';

export const maxDuration = 60;

// YouTube throttles long open-ended reads, and functions should stay short,
// so we answer every range with at most this many bytes. <video> asks again.
const CHUNK = 4 * 1024 * 1024;

/**
 * GET /api/stillroom/yt/stream?v=<id>&itag=<n> with a Range header. A same-origin pipe
 * for one video-only stream, so the browser can draw its frames into a canvas.
 */
export async function GET(req: NextRequest) {
  if (!(await signedIn())) return new NextResponse('Sign in first.', { status: 401 });
  const v = req.nextUrl.searchParams.get('v') ?? '';
  const itag = Number(req.nextUrl.searchParams.get('itag'));
  if (!/^[\w-]{11}$/.test(v) || !Number.isInteger(itag)) return new NextResponse('Bad request', { status: 400 });

  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') ?? '');
  const start = range ? Number(range[1]) : 0;
  let end = range?.[2] ? Number(range[2]) : start + CHUNK - 1;
  end = Math.min(end, start + CHUNK - 1);

  for (const fresh of [false, true]) {
    let r;
    try { r = await resolve(v, fresh); } catch { return new NextResponse('YouTube refused this video.', { status: 502 }); }
    const url = r.urls.get(itag);
    const fmt = r.info.formats.find((f) => f.itag === itag);
    if (!url || !fmt) return new NextResponse('Unknown stream', { status: 404 });
    const total = fmt.size;
    if (total != null && start >= total) return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
    if (total != null) end = Math.min(end, total - 1);

    // The `range` query parameter is how YouTube's own player asks for bytes.
    const u = new URL(url);
    u.searchParams.set('range', `${start}-${end}`);
    const up = await ytFetch(u, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: '*/*' }, signal: req.signal }).catch(() => null);
    if (!up) return new NextResponse('YouTube could not be reached.', { status: 502 });
    // A 403 usually means the URL belongs to another instance's IP or expired: resolve again once.
    if (up.status === 403 && !fresh) { await up.body?.cancel(); continue; }
    if (!up.ok || !up.body) return new NextResponse(`YouTube answered ${up.status}.`, { status: 502 });
    const len = Number(up.headers.get('content-length')) || end - start + 1;
    return new NextResponse(up.body, {
      status: 206,
      headers: {
        'Content-Type': fmt.mime.split(';')[0]!,
        'Content-Length': String(len),
        'Content-Range': `bytes ${start}-${start + len - 1}/${total ?? '*'}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  }
  return new NextResponse('YouTube refused this stream.', { status: 502 });
}
