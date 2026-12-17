import { NextResponse, type NextRequest } from 'next/server';
import { resolve, videoId } from '@/shots/youtube';
import { signedIn } from '@/shots/route-auth';

export const maxDuration = 30;

/** GET /api/stillroom/yt/info?url=… → title, length and every video-only stream, best first. */
export async function GET(req: NextRequest) {
  if (!(await signedIn())) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const id = videoId(req.nextUrl.searchParams.get('url') ?? '');
  if (!id) return NextResponse.json({ error: 'That doesn’t look like a YouTube link.' }, { status: 400 });
  try {
    const { info } = await resolve(id);
    return NextResponse.json(info, { headers: { 'Cache-Control': 'private, max-age=600' } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    const error = /fetch failed|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|socket|network/i.test(msg)
      ? 'Stillroom could not reach YouTube just now. Try again in a minute, or download the video and drop the file in instead.'
      : /bot|sign in|login/i.test(msg)
        ? 'YouTube asked for a sign-in before it would share this video with our server. Download it and drop the file in instead.'
        : `YouTube refused this video${msg ? ` (${msg.replace(/\.$/, '')})` : ''}. Download it and drop the file in instead.`;
    return NextResponse.json({ error }, { status: 502 });
  }
}
