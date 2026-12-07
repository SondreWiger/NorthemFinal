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
    const msg = e instanceof Error ? e.message : 'YouTube could not be reached.';
    return NextResponse.json({ error: `YouTube refused this video: ${msg}. Download it and drop the file in instead.` }, { status: 502 });
  }
}
