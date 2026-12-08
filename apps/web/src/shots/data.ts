import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { env, hasSupabase } from '@northem/core/env';
import { DEMO_FILMS, DEMO_SHOTS, DEMO_USER } from './demo';
import { FACETS, FOCAL_BANDS, HUES, type FacetKey } from './vocab';
import type { Pack, Collection, Facets, Film, Note, PublicFilm, PublicFilmRef, Query, Shot } from './types';

export const PAGE = 60;
export const SHOT_COLS = '*, film:sd_films!inner(id, title, year, director, cinematographer, kind, is_own)';

/** Public URL of a still. Demo stills are inline SVG. */
export function stillUrl(path: string): string {
  if (path.startsWith('data:')) return path;
  return `${env.supabaseUrl}/storage/v1/object/public/shots/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/** The small copy for grids and strips; older stills only have the full one. */
export function thumbUrl(s: { storage_path: string; thumb_path?: string | null }): string {
  return stillUrl(s.thumb_path || s.storage_path);
}

/** Both files of a still, for deleting. */
export function filesOf(rows: { storage_path: unknown; thumb_path?: unknown }[]): string[] {
  return rows.flatMap((r) => [r.storage_path, r.thumb_path]).filter((p): p is string => typeof p === 'string' && p.length > 0 && !p.startsWith('data:'));
}

export type Me = { id: string; name: string; email: string | null; verified: boolean; avatar: string | null; moderator: boolean };

/** The signed-in person. Any account may use the library; RLS decides what they see. */
export const session = cache(async () => {
  if (!hasSupabase) return { db: null, me: { id: DEMO_USER, name: 'Demo', email: null, verified: false, avatar: null, moderator: true } as Me, demo: true as const };
  const db = await supabaseServer();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect('/login');
  const [{ data: p }, { data: moderator }] = await Promise.all([
    db.from('profiles').select('display_name, avatar_url').eq('id', data.user.id).maybeSingle(),
    db.rpc('sd_is_moderator'),
  ]);
  const name = (p?.display_name as string | null) || data.user.email?.split('@')[0] || 'You';
  return { db, me: { id: data.user.id, name, email: data.user.email ?? null, verified: Boolean(data.user.email_confirmed_at), avatar: (p?.avatar_url as string | null) ?? null, moderator: moderator === true } as Me, demo: false as const };
});

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const many = (v: string | string[] | undefined) => one(v).split(',').map((s) => s.trim()).filter(Boolean);

export function parseQuery(sp: Record<string, string | string[] | undefined>): Query {
  const facets: Query['facets'] = {};
  for (const f of FACETS) {
    const keys = many(sp[f.key]).filter((k) => f.opts.some(([o]) => o === k));
    if (keys.length) facets[f.key] = keys;
  }
  const sort = one(sp.sort);
  return {
    q: one(sp.q).slice(0, 120),
    film: /^[0-9a-f-]{36}$/i.test(one(sp.film)) ? one(sp.film) : '',
    hue: many(sp.hue).filter((h) => HUES.some(([k]) => k === h)),
    focal: FOCAL_BANDS.some(([k]) => k === one(sp.focal)) ? one(sp.focal) : '',
    aspect: one(sp.aspect).slice(0, 12),
    camera: one(sp.camera).slice(0, 120),
    lens: one(sp.lens).slice(0, 120),
    stock: one(sp.stock).slice(0, 120),
    tag: one(sp.tag).slice(0, 60),
    sort: sort === 'film' || sort === 'focal' ? sort : 'new',
    page: Math.max(1, Math.min(200, Number(one(sp.page)) || 1)),
    facets,
  };
}

export function activeFilters(q: Query): number {
  return [q.q, q.film, q.focal, q.aspect, q.camera, q.lens, q.stock, q.tag].filter(Boolean).length + q.hue.length
    + Object.values(q.facets).reduce((n, v) => n + (v?.length ?? 0), 0);
}

/** Words only, for a websearch query that can't break the PostgREST filter syntax. */
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 1).slice(0, 8);

function demoMatch(s: Shot, q: Query): boolean {
  if (q.film && s.film_id !== q.film) return false;
  if (q.hue.length && !q.hue.includes(s.hue ?? '')) return false;
  if (q.aspect && s.aspect_ratio !== q.aspect) return false;
  if (q.camera && s.camera !== q.camera) return false;
  if (q.lens && s.lens !== q.lens) return false;
  if (q.stock && s.film_stock !== q.stock) return false;
  if (q.tag && !s.tags.includes(q.tag)) return false;
  if (q.focal) {
    const band = FOCAL_BANDS.find(([k]) => k === q.focal)!;
    if (s.focal_mm == null || s.focal_mm < band[2] || s.focal_mm > band[3]) return false;
  }
  for (const [k, v] of Object.entries(q.facets)) if (v?.length && !v.includes((s as unknown as Record<string, string>)[k] ?? '')) return false;
  if (q.q) {
    const hay = [s.film.title, s.film.director, s.film.cinematographer, s.scene, s.description, s.how, s.camera, s.lens, s.location, ...s.tags].join(' ').toLowerCase();
    if (!words(q.q).every((w) => hay.includes(w))) return false;
  }
  return true;
}

function sortShots(list: Shot[], sort: Query['sort']) {
  if (sort === 'film') return list.sort((a, b) => a.film.title.localeCompare(b.film.title));
  if (sort === 'focal') return list.sort((a, b) => (a.focal_mm ?? 9999) - (b.focal_mm ?? 9999));
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function searchShots(q: Query): Promise<{ shots: Shot[]; total: number }> {
  const { db } = await session();
  if (!db) {
    const all = sortShots(DEMO_SHOTS.filter((s) => demoMatch(s, q)), q.sort);
    return { shots: all.slice((q.page - 1) * PAGE, q.page * PAGE), total: all.length };
  }
  let req = db.from('sd_shots').select(SHOT_COLS, { count: 'exact' });
  if (q.film) req = req.eq('film_id', q.film);
  if (q.hue.length) req = req.in('hue', q.hue);
  if (q.aspect) req = req.eq('aspect_ratio', q.aspect);
  if (q.camera) req = req.eq('camera', q.camera);
  if (q.lens) req = req.eq('lens', q.lens);
  if (q.stock) req = req.eq('film_stock', q.stock);
  if (q.tag) req = req.contains('tags', [q.tag]);
  if (q.focal) {
    const band = FOCAL_BANDS.find(([k]) => k === q.focal)!;
    req = req.gte('focal_mm', band[2]).lte('focal_mm', band[3]);
  }
  for (const [k, v] of Object.entries(q.facets) as [FacetKey, string[]][]) if (v.length) req = req.in(k, v);
  const w = words(q.q);
  if (w.length) {
    // Film title, director and DP live on the film: match those first, then
    // OR them with the shot's own text.
    const like = `%${w.join('%')}%`;
    const { data: films } = await db.from('sd_films').select('id').or(`title.ilike.${like},director.ilike.${like},cinematographer.ilike.${like}`).limit(200);
    const ids = (films ?? []).map((f) => f.id as string);
    const fts = `search.wfts(simple).${w.join(' ')}`;
    req = ids.length ? req.or(`${fts},film_id.in.(${ids.join(',')})`) : req.filter('search', 'wfts(simple)', w.join(' '));
  }
  req = q.sort === 'focal' ? req.order('focal_mm', { ascending: true, nullsFirst: false })
    : q.sort === 'film' ? req.order('film_id').order('sort')
    : req.order('created_at', { ascending: false });
  const { data, count } = await req.range((q.page - 1) * PAGE, q.page * PAGE - 1);
  return { shots: (data ?? []) as Shot[], total: count ?? 0 };
}

export const facets = cache(async (): Promise<Facets> => {
  const { db } = await session();
  if (!db) {
    const count = (k: keyof Shot) => {
      const m = new Map<string, number>();
      for (const s of DEMO_SHOTS) {
        const v = s[k];
        for (const x of Array.isArray(v) ? v : [v]) if (typeof x === 'string' && x) m.set(x, (m.get(x) ?? 0) + 1);
      }
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    return { camera: count('camera'), lens: count('lens'), film_stock: count('film_stock'), aspect_ratio: count('aspect_ratio'), tags: count('tags'), total: DEMO_SHOTS.length };
  }
  const { data } = await db.rpc('sd_facets');
  return (data ?? { camera: [], lens: [], film_stock: [], aspect_ratio: [], tags: [], total: 0 }) as Facets;
});

export async function getShot(id: string) {
  const { db } = await session();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!db) {
    const shot = DEMO_SHOTS.find((s) => s.id === id);
    if (!shot) return null;
    return { shot, film: DEMO_FILMS.find((f) => f.id === shot.film_id)!, siblings: DEMO_SHOTS.filter((s) => s.film_id === shot.film_id), canEdit: true };
  }
  const { data: shot } = await db.from('sd_shots').select(SHOT_COLS).eq('id', id).maybeSingle();
  if (!shot) return null;
  const [{ data: film }, { data: siblings }, { data: canEditFilm }] = await Promise.all([
    db.from('sd_films').select('*').eq('id', shot.film_id).single(),
    db.from('sd_shots').select('id, film_id, storage_path, thumb_path, width, height, scene').eq('film_id', shot.film_id).order('sort').order('created_at').limit(400),
    db.rpc('sd_can_edit_film', { p_film: shot.film_id }),
  ]);
  const { me } = await session();
  return { shot: shot as Shot, film: film as Film, siblings: (siblings ?? []) as Pick<Shot, 'id' | 'film_id' | 'storage_path' | 'thumb_path' | 'width' | 'height' | 'scene'>[], canEdit: shot.created_by === me.id || canEditFilm === true };
}

export async function listFilms(): Promise<(Film & { shots: number; cover: string | null })[]> {
  const { db } = await session();
  if (!db) {
    return DEMO_FILMS.map((f) => {
      const s = DEMO_SHOTS.filter((x) => x.film_id === f.id);
      return { ...f, shots: s.length, cover: s[0]?.storage_path ?? null };
    });
  }
  const { data } = await db.from('sd_films').select('*, sd_shots(count)').order('title');
  const films = (data ?? []) as (Film & { sd_shots: { count: number }[] })[];
  const covers = new Map<string, string>();
  if (films.length) {
    const { data: firsts } = await db.from('sd_shots').select('film_id, storage_path, thumb_path').in('film_id', films.map((f) => f.id)).order('sort').order('created_at').limit(1000);
    for (const s of firsts ?? []) if (!covers.has(s.film_id as string)) covers.set(s.film_id as string, (s.thumb_path || s.storage_path) as string);
  }
  return films.map(({ sd_shots, ...f }) => ({ ...f, shots: sd_shots?.[0]?.count ?? 0, cover: covers.get(f.id) ?? null }));
}

export async function getFilm(id: string) {
  const { db, me } = await session();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!db) {
    const film = DEMO_FILMS.find((f) => f.id === id);
    return film ? { film, shots: DEMO_SHOTS.filter((s) => s.film_id === id), canEdit: true } : null;
  }
  const { data: film } = await db.from('sd_films').select('*').eq('id', id).maybeSingle();
  if (!film) return null;
  const [{ data: shots }, { data: canEdit }] = await Promise.all([
    db.from('sd_shots').select(SHOT_COLS).eq('film_id', id).order('sort').order('created_at').limit(500),
    db.rpc('sd_can_edit_film', { p_film: id }),
  ]);
  return { film: film as Film, shots: (shots ?? []) as Shot[], canEdit: film.created_by === me.id || canEdit === true };
}

const DEMO_COLLECTIONS: Collection[] = [
  { id: 'c0000001-0000-4000-8000-000000000000', owner_id: DEMO_USER, org_id: null, visibility: 'private', name: 'Night exteriors', description: 'Wet streets, practicals, neon. For the Erotomania night block.', cinderra_board_id: null, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-05T10:00:00Z', count: 5, cover: [] },
  { id: 'c0000002-0000-4000-8000-000000000000', owner_id: DEMO_USER, org_id: null, visibility: 'org', name: 'Window light', description: 'Soft side light through a window, every way we like it.', cinderra_board_id: null, created_at: '2026-12-02T10:00:00Z', updated_at: '2026-12-06T10:00:00Z', count: 4, cover: [] },
  { id: 'c0000003-0000-4000-8000-000000000000', owner_id: DEMO_USER, org_id: null, visibility: 'everyone', name: 'SSTV look', description: 'Reference for the next Spoke edit.', cinderra_board_id: null, created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-04T10:00:00Z', count: 3, cover: [] },
];
const DEMO_MEMBERS: Record<string, string[]> = {
  c0000001: ['night exterior', 'neon', 'night'],
  c0000002: ['window light'],
  c0000003: ['mtb'],
};
function demoMembers(id: string) {
  const tags = DEMO_MEMBERS[id.slice(0, 8)] ?? [];
  return DEMO_SHOTS.filter((s) => s.tags.some((t) => tags.includes(t)));
}

/** My collections (newest first), with three cover stills each. */
export const myCollections = cache(async (): Promise<Collection[]> => {
  const { db, me } = await session();
  if (!db) return DEMO_COLLECTIONS.map((c) => { const m = demoMembers(c.id); return { ...c, count: m.length, cover: m.slice(0, 3).map((s) => s.storage_path) }; });
  const { data } = await db.from('sd_collections').select('*, sd_collection_shots(count)').eq('owner_id', me.id).order('updated_at', { ascending: false });
  const cols = (data ?? []) as (Collection & { sd_collection_shots: { count: number }[] })[];
  const covers = new Map<string, string[]>();
  if (cols.length) {
    const { data: links } = await db.from('sd_collection_shots').select('collection_id, sd_shots(storage_path, thumb_path)').in('collection_id', cols.map((c) => c.id)).order('added_at', { ascending: false }).limit(cols.length * 6);
    for (const l of (links ?? []) as unknown as { collection_id: string; sd_shots: { storage_path: string; thumb_path: string | null } | null }[]) {
      const arr = covers.get(l.collection_id) ?? [];
      if (arr.length < 3 && l.sd_shots) arr.push(l.sd_shots.thumb_path || l.sd_shots.storage_path);
      covers.set(l.collection_id, arr);
    }
  }
  return cols.map(({ sd_collection_shots, ...c }) => ({ ...c, count: sd_collection_shots?.[0]?.count ?? 0, cover: covers.get(c.id) ?? [] }));
});

/** Collections others shared with everyone or with my company. */
export async function sharedCollections(): Promise<Collection[]> {
  const { db, me } = await session();
  if (!db) return [];
  const { data } = await db.from('sd_collections').select('*, sd_collection_shots(count)').neq('owner_id', me.id).order('updated_at', { ascending: false }).limit(60);
  return ((data ?? []) as (Collection & { sd_collection_shots: { count: number }[] })[]).map(({ sd_collection_shots, ...c }) => ({ ...c, count: sd_collection_shots?.[0]?.count ?? 0, cover: [] }));
}

export async function getCollection(id: string) {
  const { db, me } = await session();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (!db) {
    const c = DEMO_COLLECTIONS.find((x) => x.id === id);
    if (!c) return null;
    const shots = demoMembers(id);
    return { collection: { ...c, count: shots.length, cover: [] }, shots, mine: true };
  }
  const { data: c } = await db.from('sd_collections').select('*').eq('id', id).maybeSingle();
  if (!c) return null;
  const { data: links } = await db.from('sd_collection_shots').select(`added_at, note, shot:sd_shots(${SHOT_COLS})`).eq('collection_id', id).order('added_at', { ascending: false }).limit(500);
  const shots = ((links ?? []) as unknown as { shot: Shot | null }[]).map((l) => l.shot).filter((s): s is Shot => Boolean(s));
  return { collection: { ...(c as Collection), count: shots.length, cover: [] }, shots, mine: c.owner_id === me.id };
}

export async function shotsByIds(ids: string[]): Promise<Shot[]> {
  const clean = ids.filter((i) => /^[0-9a-f-]{36}$/i.test(i)).slice(0, 200);
  if (!clean.length) return [];
  const { db } = await session();
  if (!db) return clean.map((i) => DEMO_SHOTS.find((s) => s.id === i)).filter((s): s is Shot => Boolean(s));
  const { data } = await db.from('sd_shots').select(SHOT_COLS).in('id', clean);
  const byId = new Map(((data ?? []) as Shot[]).map((s) => [s.id, s]));
  return clean.map((i) => byId.get(i)).filter((s): s is Shot => Boolean(s));
}

export type MyOrg = { id: string; name: string; role: string };
export const myOrgs = cache(async (): Promise<MyOrg[]> => {
  const { db } = await session();
  if (!db) return [{ id: '00000000-0000-0000-0000-00000000000e', name: 'Northem', role: 'owner' }];
  const { data } = await db.rpc('my_orgs');
  return ((data ?? []) as MyOrg[]).map((o) => ({ id: o.id, name: o.name, role: o.role }));
});

export async function recentExports() {
  const { db } = await session();
  if (!db) return [];
  const { data } = await db.from('sd_exports').select('id, board_id, title, shots, created_at').order('created_at', { ascending: false }).limit(8);
  return (data ?? []) as { id: string; board_id: string; title: string; shots: number; created_at: string }[];
}

/** Library-wide numbers for the strip. */
export const stats = cache(async () => {
  const { db } = await session();
  if (!db) return { shots: DEMO_SHOTS.length, films: DEMO_FILMS.length };
  const [{ count: shots }, { count: films }] = await Promise.all([
    db.from('sd_shots').select('id', { count: 'exact', head: true }),
    db.from('sd_films').select('id', { count: 'exact', head: true }),
  ]);
  return { shots: shots ?? 0, films: films ?? 0 };
});

// ---------------------------------------------------------------------------
// Packs and review
// ---------------------------------------------------------------------------

const PACK_COLS = `*, film:sd_films!inner(id, title, year, director, cinematographer, visibility, review_status, imdb_id, kind), shots:sd_shots(${SHOT_COLS})`;

function demoPacks(): Pack[] {
  const by = (film: string) => DEMO_SHOTS.filter((s) => s.film_id === film);
  const filmRef = (id: string) => { const f = DEMO_FILMS.find((x) => x.id === id)!; return { id: f.id, title: f.title, year: f.year, director: f.director, cinematographer: f.cinematographer, visibility: f.visibility, review_status: 'approved' as const, imdb_id: f.imdb_id, kind: f.kind }; };
  const [a, b, c] = DEMO_FILMS;
  const mk = (id: string, film: string, status: Pack['status'], note: string | null, review: string | null, day: number, n: number, who: string): Pack => ({
    id, film_id: film, submitted_by: DEMO_USER, status, note, review_note: review, reviewed_at: status === 'pending' ? null : `2026-12-0${day + 1}T12:00:00Z`,
    created_at: `2026-12-0${day}T09:30:00Z`, film: { ...filmRef(film), review_status: status === 'pending' && day > 5 ? 'pending' : 'approved' }, shots: by(film).slice(0, n).map((s) => ({ ...s, review_status: status })), submitter: who,
  });
  return [
    mk('a0000001-0000-4000-8000-000000000000', a!.id, 'pending', 'Frame grabs from our own grade, 4K ProRes.', null, 6, 4, 'Ida Holm'),
    mk('a0000002-0000-4000-8000-000000000000', b!.id, 'pending', 'Stills from the distributor’s press kit.', null, 5, 3, 'Martin Aas'),
    mk('a0000003-0000-4000-8000-000000000000', c!.id, 'approved', 'Our own production stills.', null, 3, 3, 'Demo'),
    mk('a0000004-0000-4000-8000-000000000000', a!.id, 'rejected', 'Screenshots from a stream.', 'Several frames have a player overlay and subtitles. Grab them clean and send again.', 2, 2, 'Demo'),
  ];
}

/** What I have sent, newest first, with its stills. */
export async function myPacks(): Promise<Pack[]> {
  const { db, me } = await session();
  if (!db) return demoPacks().filter((p) => p.submitter === 'Demo' || p.status === 'pending');
  const { data } = await db.from('sd_packs').select(PACK_COLS).eq('submitted_by', me.id).order('created_at', { ascending: false }).limit(100);
  return (data ?? []) as Pack[];
}

/** The moderators' queue: packs waiting, oldest first, and public films waiting with no pack. */
export async function reviewQueue(): Promise<{ packs: Pack[]; films: (Film & { submitter: string })[]; recent: Pack[] }> {
  const { db, me } = await session();
  if (!me.moderator) return { packs: [], films: [], recent: [] };
  if (!db) { const all = demoPacks(); return { packs: all.filter((p) => p.status === 'pending'), films: [], recent: all.filter((p) => p.status !== 'pending') }; }
  const [{ data: packs }, { data: films }, { data: recent }] = await Promise.all([
    db.from('sd_packs').select(PACK_COLS).eq('status', 'pending').order('created_at').limit(50),
    db.from('sd_films').select('*').eq('review_status', 'pending').order('created_at').limit(50),
    db.from('sd_packs').select(PACK_COLS).neq('status', 'pending').order('reviewed_at', { ascending: false }).limit(12),
  ]);
  const list = (packs ?? []) as Pack[];
  const withPack = new Set(list.map((p) => p.film_id));
  const lonely = ((films ?? []) as Film[]).filter((f) => !withPack.has(f.id));
  const ids = [...new Set([...list.map((p) => p.submitted_by), ...lonely.map((f) => f.created_by), ...((recent ?? []) as Pack[]).map((p) => p.submitted_by)])];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: people } = await db.from('profiles').select('id, display_name').in('id', ids);
    for (const p of people ?? []) names.set(p.id as string, (p.display_name as string) || 'Someone');
  }
  const named = (p: Pack) => ({ ...p, submitter: names.get(p.submitted_by) ?? 'Someone' });
  return { packs: list.map(named), films: lonely.map((f) => ({ ...f, submitter: names.get(f.created_by) ?? 'Someone' })), recent: ((recent ?? []) as Pack[]).map(named) };
}

/** For the badge on the Review tab. */
export const pendingReviews = cache(async (): Promise<number> => {
  const { me } = await session();
  if (!me.moderator) return 0;
  const q = await reviewQueue();
  return q.packs.length + q.films.length;
});

// ---------------------------------------------------------------------------
// Notes and marks
// ---------------------------------------------------------------------------

const DEMO_NOTES: Note[] = [
  { id: 'n0000001-0000-4000-8000-000000000000', shot_id: '', author_id: DEMO_USER, body: 'Hard key from camera left through the window. Look at the shadow edge on the wall: no diffusion.', shared: true, x: 0.08, y: 0.12, w: 0.3, h: 0.45, colour: null, created_at: '2026-12-06T10:00:00Z', updated_at: '2026-12-06T10:00:00Z', author: 'Ida Holm' },
  { id: 'n0000002-0000-4000-8000-000000000000', shot_id: '', author_id: DEMO_USER, body: 'Practical in frame, dimmed right down. Use this for the kitchen scene.', shared: false, x: 0.72, y: 0.3, w: null, h: null, colour: null, created_at: '2026-12-07T09:00:00Z', updated_at: '2026-12-07T09:00:00Z', author: 'Demo' },
];

/** Notes on a still I may see: mine (private or shared) and others' shared ones, oldest first. */
export async function getNotes(shotId: string): Promise<Note[]> {
  const { db, me } = await session();
  if (!db) return shotId === DEMO_SHOTS[0]?.id ? DEMO_NOTES.map((n) => ({ ...n, shot_id: shotId, mine: n.author === 'Demo' })) : [];
  const { data } = await db.from('sd_notes').select('*').eq('shot_id', shotId).order('created_at').limit(200);
  const notes = (data ?? []) as Note[];
  const ids = [...new Set(notes.map((n) => n.author_id))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: people } = await db.from('profiles').select('id, display_name').in('id', ids);
    for (const p of people ?? []) names.set(p.id as string, (p.display_name as string) || 'Someone');
  }
  return notes.map((n) => ({ ...n, author: n.author_id === me.id ? me.name : names.get(n.author_id) ?? 'Someone', mine: n.author_id === me.id }));
}

/** How many notes each still has, for the small badge in grids. */
export async function noteCounts(shotIds: string[]): Promise<Record<string, number>> {
  const { db } = await session();
  const out: Record<string, number> = {};
  if (!db || !shotIds.length) return out;
  const { data } = await db.from('sd_notes').select('shot_id').in('shot_id', shotIds.slice(0, 200)).limit(2000);
  for (const r of data ?? []) out[r.shot_id as string] = (out[r.shot_id as string] ?? 0) + 1;
  return out;
}

// ---------------------------------------------------------------------------
// Public pages (no account): approved films only
// ---------------------------------------------------------------------------

async function anonDb() {
  if (!hasSupabase) return null;
  return supabaseServer();
}

function demoPublic(f: Film): PublicFilmRef {
  const s = DEMO_SHOTS.filter((x) => x.film_id === f.id);
  return { id: f.id, title: f.title, year: f.year, director: f.director, cinematographer: f.cinematographer, kind: f.kind, updated_at: f.created_at, shots: s.length, cover: s[0]?.storage_path ?? null };
}

export const publicFilms = cache(async (): Promise<PublicFilmRef[]> => {
  const db = await anonDb();
  if (!db) return DEMO_FILMS.filter((f) => f.visibility === 'everyone').map(demoPublic);
  const { data } = await db.rpc('sd_public_films');
  return (data ?? []) as PublicFilmRef[];
});

export const publicFilm = cache(async (id: string): Promise<PublicFilm | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await anonDb();
  if (!db) {
    const film = DEMO_FILMS.find((f) => f.id === id && f.visibility === 'everyone');
    if (!film) return null;
    const shots = DEMO_SHOTS.filter((s) => s.film_id === id);
    return { film, shots: shots.slice(0, 12), total: shots.length };
  }
  const { data } = await db.rpc('sd_public_film', { p_id: id });
  return (data ?? null) as PublicFilm | null;
});

export const publicStats = cache(async (): Promise<{ films: number; stills: number; people: number }> => {
  const db = await anonDb();
  if (!db) return { films: DEMO_FILMS.length, stills: DEMO_SHOTS.length, people: 3 };
  const { data } = await db.rpc('sd_public_stats');
  return (data ?? { films: 0, stills: 0, people: 0 }) as { films: number; stills: number; people: number };
});

export type SharedCollection = { id: string; name: string; description: string | null; owner: string; updated_at: string; shots: (Pick<Shot, 'id' | 'storage_path' | 'thumb_path' | 'width' | 'height' | 'palette' | 'scene' | 'focal_mm' | 'aperture' | 'frame_size' | 'camera' | 'lens' | 'aspect_ratio' | 'timecode'> & { note: string | null; film: { id: string; title: string; year: number | null; director: string | null; cinematographer: string | null } })[] };

export const sharedCollection = cache(async (token: string): Promise<SharedCollection | null> => {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const db = await anonDb();
  if (!db) {
    if (token !== 'demo-share-link-000001') return null;
    const shots = DEMO_SHOTS.slice(0, 9).map((s) => ({ ...s, note: null }));
    return { id: DEMO_COLLECTIONS[0]!.id, name: DEMO_COLLECTIONS[0]!.name, description: DEMO_COLLECTIONS[0]!.description, owner: 'Demo', updated_at: DEMO_COLLECTIONS[0]!.updated_at, shots };
  }
  const { data } = await db.rpc('sd_shared_collection', { p_token: token });
  return (data ?? null) as SharedCollection | null;
});
