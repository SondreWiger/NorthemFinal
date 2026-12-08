import { NextResponse } from 'next/server';
import { hasSupabase } from '@northem/core/env';
import { supabaseServer } from '@northem/core/supabase/server';
import { stillUrl } from '@/shots/data';

export const maxDuration = 60;

/** GET /api/stillroom/export → everything I added to Stillroom, as one JSON file (data portability). */
export async function GET() {
  if (!hasSupabase) return NextResponse.json({ note: 'Demo library: nothing stored.' });
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getUser();
  const me = auth.user;
  if (!me) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const all = async (table: string, col: string) => {
    const out: Record<string, unknown>[] = [];
    for (let from = 0; from < 50_000; from += 1000) {
      const { data } = await db.from(table).select('*').eq(col, me.id).range(from, from + 999);
      out.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const [profile, films, shots, packs, notes, collections, exports] = await Promise.all([
    db.from('profiles').select('display_name, headline, avatar_url, created_at').eq('id', me.id).maybeSingle().then((r) => r.data),
    all('sd_films', 'created_by'), all('sd_shots', 'created_by'), all('sd_packs', 'submitted_by'),
    all('sd_notes', 'author_id'), all('sd_collections', 'owner_id'), all('sd_exports', 'user_id'),
  ]);
  const colIds = collections.map((c) => c.id as string);
  const links = colIds.length ? (await db.from('sd_collection_shots').select('collection_id, shot_id, note, added_at').in('collection_id', colIds).limit(20_000)).data ?? [] : [];
  const body = {
    exported_at: new Date().toISOString(),
    service: 'Stillroom (sd.northem.group)',
    account: { id: me.id, email: me.email, created_at: me.created_at, ...profile },
    films, packs, notes, exports,
    stills: shots.map((s) => ({ ...s, file_url: stillUrl(s.storage_path as string), thumb_url: s.thumb_path ? stillUrl(s.thumb_path as string) : null })),
    collections: collections.map((c) => ({ ...c, stills: links.filter((l) => l.collection_id === c.id) })),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="stillroom-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
