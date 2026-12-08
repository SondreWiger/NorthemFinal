'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath as revalidateRoute } from 'next/cache';

// Pages are served at /x on sd.northem.group but live under app/sd/x.
const revalidatePath = (path: string) => revalidateRoute(path === '/' ? '/sd' : `/sd${path}`);
import { filesOf, session, shotsByIds, stillUrl } from './data';
import { cinderraBoardHref, cinderraReady, importToCinderra } from './cinderra';
import {
  ANGLE, COLOUR_TONE, COMPOSITION, FILM_KIND, FRAME_SIZE, HUES, INT_EXT, LENS_TYPE, LIGHT_DIRECTION, LIGHT_KEY,
  LIGHT_QUALITY, LIGHT_SOURCE, MOVEMENT, SHOT_TYPE, TIME_OF_DAY, VISIBILITY, type Opt,
} from './vocab';

export interface Result { ok?: boolean; message?: string; href?: string; id?: string }

const DEMO: Result = { message: 'This is the demo library. Connect Supabase to save anything.' };
const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

const text = (fd: FormData, k: string, max = 400) => {
  const v = String(fd.get(k) ?? '').trim().slice(0, max);
  return v || null;
};
const pick = (fd: FormData, k: string, opts: readonly Opt[]) => {
  const v = String(fd.get(k) ?? '');
  return opts.some(([o]) => o === v) ? v : null;
};
const numIn = (fd: FormData, k: string, min: number, max: number) => {
  const raw = String(fd.get(k) ?? '').replace(',', '.').replace(/[^\d.]/g, '');
  const n = Number(raw);
  return raw && Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const list = (fd: FormData, k: string) => [...new Set(String(fd.get(k) ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).map((t) => t.slice(0, 40)))].slice(0, 30);

/** Every editable shot field, read from a form. Empty fields become null. */
function shotFields(fd: FormData) {
  return {
    scene: text(fd, 'scene', 200), description: text(fd, 'description', 2000), how: text(fd, 'how', 4000), timecode: text(fd, 'timecode', 20),
    tags: list(fd, 'tags'),
    camera: text(fd, 'camera', 120), lens: text(fd, 'lens', 120), lens_type: pick(fd, 'lens_type', LENS_TYPE), focal_mm: numIn(fd, 'focal_mm', 1, 2999),
    aperture: text(fd, 'aperture', 20), shutter: text(fd, 'shutter', 20), iso: numIn(fd, 'iso', 1, 409600), fps: numIn(fd, 'fps', 1, 10000),
    filters: text(fd, 'filters', 200), film_stock: text(fd, 'film_stock', 120), aspect_ratio: text(fd, 'aspect_ratio', 12),
    frame_size: pick(fd, 'frame_size', FRAME_SIZE), shot_type: pick(fd, 'shot_type', SHOT_TYPE), angle: pick(fd, 'angle', ANGLE),
    composition: pick(fd, 'composition', COMPOSITION), movement: pick(fd, 'movement', MOVEMENT), people: numIn(fd, 'people', 0, 1000),
    light_quality: pick(fd, 'light_quality', LIGHT_QUALITY), light_key: pick(fd, 'light_key', LIGHT_KEY), light_direction: pick(fd, 'light_direction', LIGHT_DIRECTION),
    light_source: pick(fd, 'light_source', LIGHT_SOURCE), colour_tone: pick(fd, 'colour_tone', COLOUR_TONE), lighting_notes: text(fd, 'lighting_notes', 2000),
    int_ext: pick(fd, 'int_ext', INT_EXT), time_of_day: pick(fd, 'time_of_day', TIME_OF_DAY), location_type: text(fd, 'location_type', 80), location: text(fd, 'location', 160),
  };
}

function filmFields(fd: FormData) {
  const year = numIn(fd, 'year', 1878, 2100);
  const imdb = text(fd, 'imdb_id', 20);
  const visibility = pick(fd, 'visibility', VISIBILITY) ?? 'everyone';
  const org = String(fd.get('org_id') ?? '');
  return {
    title: text(fd, 'title', 200), year: year == null ? null : Math.round(year), kind: pick(fd, 'kind', FILM_KIND) ?? 'feature',
    is_own: fd.get('is_own') === 'on', visibility, org_id: isId(org) ? org : null,
    director: text(fd, 'director', 160), cinematographer: text(fd, 'cinematographer', 160), production_designer: text(fd, 'production_designer', 160),
    costume_designer: text(fd, 'costume_designer', 160), editor: text(fd, 'editor', 160), colourist: text(fd, 'colourist', 160), gaffer: text(fd, 'gaffer', 160),
    studio: text(fd, 'studio', 160), country: text(fd, 'country', 80), genres: list(fd, 'genres'), aspect_ratio: text(fd, 'aspect_ratio', 12),
    camera: text(fd, 'camera', 160), lenses: text(fd, 'lenses', 200), film_stock: text(fd, 'film_stock', 160), synopsis: text(fd, 'synopsis', 3000),
    imdb_id: imdb && /^tt\d{5,10}$/.test(imdb) ? imdb : null,
  };
}

// ---------------------------------------------------------------------------
// Films
// ---------------------------------------------------------------------------

export async function saveFilm(_prev: Result | null, fd: FormData): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const f = filmFields(fd);
  if (!f.title) return { message: 'Give the film a title.' };
  if (f.visibility === 'org' && !f.org_id) return { message: 'Pick the company that may see it.' };
  const id = String(fd.get('id') ?? '');
  if (isId(id)) {
    const { error } = await db.from('sd_films').update(f).eq('id', id);
    if (error) return { message: error.message };
    revalidatePath(`/films/${id}`);
    redirect(`/films/${id}`);
  }
  const { data, error } = await db.from('sd_films').insert(f).select('id').single();
  if (error || !data) return { message: error?.message ?? 'Could not save the film.' };
  revalidatePath('/films');
  redirect(`/films/${data.id}/add`);
}

export async function deleteFilm(fd: FormData) {
  const { db } = await session();
  const id = String(fd.get('id') ?? '');
  if (!db || !isId(id)) return;
  const { data: shots } = await db.from('sd_shots').select('storage_path, thumb_path').eq('film_id', id);
  await db.from('sd_films').delete().eq('id', id);
  const paths = filesOf(shots ?? []);
  if (paths.length) await db.storage.from('shots').remove(paths);
  revalidatePath('/');
  redirect('/films');
}

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------

export interface NewShot {
  storage_path: string; thumb_path?: string | null; file_hash?: string | null;
  width: number; height: number; palette: string[]; hue: string | null;
  scene?: string; timecode?: string;
}

/** Which of these files (SHA-1 of the original) does the film already have? */
export async function knownHashes(filmId: string, hashes: string[]): Promise<string[]> {
  const { db } = await session();
  if (!db || !isId(filmId)) return [];
  const clean = hashes.filter((h) => /^[0-9a-f]{40}$/.test(h)).slice(0, 500);
  if (!clean.length) return [];
  const { data } = await db.rpc('sd_known_hashes', { p_film: filmId, p_hashes: clean });
  return (data ?? []) as string[];
}

/** After the browser has uploaded the stills: one row each, with the shared details from the form. */
/** One upload = one pack. For a public film it waits for review; otherwise it goes straight in. */
export async function startPack(filmId: string, note: string): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  if (!isId(filmId)) return { message: 'Pick a film.' };
  const { data, error } = await db.from('sd_packs').insert({ film_id: filmId, note: note.trim().slice(0, 2000) || null }).select('id, status').single();
  if (error || !data) return { message: error?.message ?? 'Could not start the upload.' };
  return { ok: true, id: data.id as string, message: data.status as string };
}

export async function addShots(filmId: string, uploads: NewShot[], fd: FormData, packId?: string): Promise<Result> {
  const { db, me } = await session();
  if (!db) return DEMO;
  if (!isId(filmId) || !Array.isArray(uploads) || uploads.length === 0) return { message: 'Nothing to add.' };
  const shared = shotFields(fd);
  const hues = new Set<string>(HUES.map(([k]) => k));
  const rows = uploads.slice(0, 100)
    .filter((u) => typeof u.storage_path === 'string' && u.storage_path.startsWith(`${me.id}/`))
    .map((u, i) => ({
      ...shared,
      film_id: filmId,
      pack_id: packId && isId(packId) ? packId : null,
      storage_path: u.storage_path,
      thumb_path: typeof u.thumb_path === 'string' && u.thumb_path.startsWith(`${me.id}/`) ? u.thumb_path : null,
      file_hash: typeof u.file_hash === 'string' && /^[0-9a-f]{40}$/.test(u.file_hash) ? u.file_hash : null,
      width: Number.isFinite(u.width) ? Math.round(u.width) : null,
      height: Number.isFinite(u.height) ? Math.round(u.height) : null,
      palette: Array.isArray(u.palette) ? u.palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 6) : [],
      hue: u.hue && hues.has(u.hue) ? u.hue : null,
      scene: (typeof u.scene === 'string' && u.scene.trim().slice(0, 200)) || shared.scene,
      timecode: (typeof u.timecode === 'string' && u.timecode.trim().slice(0, 20)) || null,
      sort: Date.now() % 1_000_000 + i,
    }));
  if (!rows.length) return { message: 'Upload the stills first.' };
  const { error } = await db.from('sd_shots').insert(rows);
  if (error) {
    await db.storage.from('shots').remove(filesOf(rows));
    return { message: error.message };
  }
  revalidatePath('/');
  revalidatePath(`/films/${filmId}`);
  return { ok: true, message: `${rows.length} ${rows.length === 1 ? 'still' : 'stills'} added.`, href: `/films/${filmId}` };
}

export async function saveShot(_prev: Result | null, fd: FormData): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const id = String(fd.get('id') ?? '');
  if (!isId(id)) return { message: 'Unknown shot.' };
  const { error } = await db.from('sd_shots').update(shotFields(fd)).eq('id', id);
  if (error) return { message: error.message };
  revalidatePath(`/shot/${id}`);
  redirect(`/shot/${id}`);
}

export async function deleteShot(fd: FormData) {
  const { db } = await session();
  const id = String(fd.get('id') ?? '');
  if (!db || !isId(id)) return;
  const { data } = await db.from('sd_shots').delete().eq('id', id).select('film_id, storage_path, thumb_path').maybeSingle();
  if (data) {
    await db.storage.from('shots').remove(filesOf([data]));
    redirect(`/films/${data.film_id}`);
  }
  redirect('/');
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

export async function createCollection(name: string, shotIds: string[] = []): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const clean = name.trim().slice(0, 120);
  if (!clean) return { message: 'Name the collection.' };
  const { data, error } = await db.from('sd_collections').insert({ name: clean }).select('id').single();
  if (error || !data) return { message: error?.message ?? 'Could not make the collection.' };
  if (shotIds.length) await addToCollection(data.id as string, shotIds);
  revalidatePath('/collections');
  return { ok: true, id: data.id as string, message: `Made “${clean}”.`, href: `/collections/${data.id}` };
}

export async function addToCollection(collectionId: string, shotIds: string[]): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const ids = shotIds.filter(isId).slice(0, 200);
  if (!isId(collectionId) || !ids.length) return { message: 'Nothing to add.' };
  const { error } = await db.from('sd_collection_shots').upsert(ids.map((shot_id) => ({ collection_id: collectionId, shot_id })), { onConflict: 'collection_id,shot_id', ignoreDuplicates: true });
  if (error) return { message: error.message };
  await db.from('sd_collections').update({ updated_at: new Date().toISOString() }).eq('id', collectionId);
  revalidatePath(`/collections/${collectionId}`);
  revalidatePath('/collections');
  return { ok: true, message: `Added ${ids.length} to the collection.`, href: `/collections/${collectionId}` };
}

export async function removeFromCollection(fd: FormData) {
  const { db } = await session();
  const c = String(fd.get('collection') ?? '');
  const s = String(fd.get('shot') ?? '');
  if (!db || !isId(c) || !isId(s)) return;
  await db.from('sd_collection_shots').delete().eq('collection_id', c).eq('shot_id', s);
  revalidatePath(`/collections/${c}`);
}

export async function saveCollection(_prev: Result | null, fd: FormData): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const id = String(fd.get('id') ?? '');
  const name = text(fd, 'name', 120);
  const visibility = pick(fd, 'visibility', VISIBILITY) ?? 'private';
  const org = String(fd.get('org_id') ?? '');
  if (!isId(id) || !name) return { message: 'Name the collection.' };
  if (visibility === 'org' && !isId(org)) return { message: 'Pick the company that may see it.' };
  const { error } = await db.from('sd_collections').update({ name, description: text(fd, 'description', 1000), visibility, org_id: isId(org) ? org : null }).eq('id', id);
  if (error) return { message: error.message };
  revalidatePath(`/collections/${id}`);
  return { ok: true, message: 'Saved.' };
}

export async function deleteCollection(fd: FormData) {
  const { db } = await session();
  const id = String(fd.get('id') ?? '');
  if (!db || !isId(id)) return;
  await db.from('sd_collections').delete().eq('id', id);
  revalidatePath('/collections');
  redirect('/collections');
}

// ---------------------------------------------------------------------------
// Tray and Cinderra
// ---------------------------------------------------------------------------

/** The tray lives in the browser; this turns its ids into thumbnails. */
export async function trayShots(ids: string[]) {
  const shots = await shotsByIds(Array.isArray(ids) ? ids : []);
  return shots.map((s) => ({ id: s.id, src: stillUrl(s.thumb_path || s.storage_path), title: s.film.title, year: s.film.year, scene: s.scene, w: s.width, h: s.height }));
}

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'sd.northem.group';
  return `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
}

/**
 * Send a batch to Cinderra. A new board each time, or, for a collection that
 * was sent before, more cards on the same board.
 */
export async function sendToCinderra(input: { shotIds: string[]; title: string; collectionId?: string; append?: boolean }): Promise<Result> {
  const { db, me } = await session();
  if (!db) return DEMO;
  if (!cinderraReady()) return { message: 'Cinderra is not connected on this deployment yet (SUITE_SECRET_CINDERRA).' };
  const shots = await shotsByIds(input.shotIds ?? []);
  if (!shots.length) return { message: 'Pick some shots first.' };
  const title = (input.title ?? '').trim().slice(0, 200) || 'Stillroom mood board';
  let boardId: string | null = null;
  let collectionId: string | null = null;
  if (isId(input.collectionId)) {
    const { data } = await db.from('sd_collections').select('id, owner_id, cinderra_board_id').eq('id', input.collectionId).maybeSingle();
    if (data && data.owner_id === me.id) {
      collectionId = data.id as string;
      if (input.append && data.cinderra_board_id) boardId = data.cinderra_board_id as string;
    }
  }
  const base = await origin();
  try {
    const out = await importToCinderra({
      me, title, boardId, shots,
      intro: `${title}\n${shots.length} ${shots.length === 1 ? 'shot' : 'shots'} from Stillroom · ${base.replace(/^https?:\/\//, '')}`,
      url: (s) => stillUrl(s.storage_path),
      link: (s) => `${base}/shot/${s.id}`,
    });
    await db.from('sd_exports').insert({ board_id: out.boardId, title, shots: out.added, collection_id: collectionId });
    if (collectionId) await db.from('sd_collections').update({ cinderra_board_id: out.boardId }).eq('id', collectionId);
    const href = cinderraBoardHref(out.boardId);
    return { ok: true, href, message: `${out.added} ${out.added === 1 ? 'shot' : 'shots'} ${out.created ? 'on a new board' : 'added to the board'} in Cinderra.` };
  } catch (err) {
    return { message: err instanceof Error ? err.message : 'Cinderra did not answer.' };
  }
}

// ---------------------------------------------------------------------------
// Review (Northem admins) and withdrawing your own pack
// ---------------------------------------------------------------------------

export async function reviewPack(_prev: Result | null, fd: FormData): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const id = fd.get('id');
  const approve = fd.get('decision') === 'approve';
  const note = text(fd, 'review_note', 2000) ?? '';
  if (!isId(id)) return { message: 'No such pack.' };
  if (!approve && !note) return { message: 'Say why, so the person who sent it can fix it.' };
  const { error } = await db.rpc('sd_review_pack', { p_pack: id, p_approve: approve, p_note: note || null });
  if (error) return { message: error.message };
  await tellSubmitter(db, id, approve, note).catch((e) => console.warn('[stillroom] review mail', e));
  revalidatePath('/review');
  revalidatePath('/');
  return { ok: true, message: approve ? 'Approved. It’s in the public library now.' : 'Rejected. The sender sees your reason.' };
}

export async function reviewFilm(_prev: Result | null, fd: FormData): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  const id = fd.get('id');
  const approve = fd.get('decision') === 'approve';
  const note = text(fd, 'review_note', 2000) ?? '';
  if (!isId(id)) return { message: 'No such film.' };
  if (!approve && !note) return { message: 'Say why, so the person who sent it can fix it.' };
  const { error } = await db.rpc('sd_review_film', { p_film: id, p_approve: approve, p_note: note || null });
  if (error) return { message: error.message };
  revalidatePath('/review');
  revalidatePath('/films');
  return { ok: true, message: approve ? 'Film approved.' : 'Film rejected.' };
}

export async function withdrawPack(fd: FormData) {
  const { db } = await session();
  const id = fd.get('id');
  if (!db || !isId(id)) return;
  const { data: shots } = await db.from('sd_shots').select('storage_path, thumb_path').eq('pack_id', id);
  await db.from('sd_shots').delete().eq('pack_id', id);
  const { error } = await db.from('sd_packs').delete().eq('id', id);
  if (!error && shots?.length) await db.storage.from('shots').remove(filesOf(shots));
  revalidatePath('/submissions');
}

// ---------------------------------------------------------------------------
// Notes and marks on stills
// ---------------------------------------------------------------------------

export type NoteInput = { body: string; shared: boolean; x?: number | null; y?: number | null; w?: number | null; h?: number | null };

const frac = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 10000) / 10000)) : null);

function noteRow(n: NoteInput) {
  const x = frac(n.x), y = frac(n.y);
  const point = x != null && y != null;
  const w = point ? frac(n.w) : null, h = point ? frac(n.h) : null;
  const box = w != null && h != null && w > 0.005 && h > 0.005;
  return {
    body: String(n.body ?? '').trim().slice(0, 2000), shared: Boolean(n.shared),
    x: point ? x : null, y: point ? y : null, w: box ? Math.min(w, 1 - x!) : null, h: box ? Math.min(h, 1 - y!) : null,
  };
}

export async function addNote(shotId: string, n: NoteInput): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  if (!isId(shotId)) return { message: 'Unknown still.' };
  const row = noteRow(n);
  if (!row.body) return { message: 'Write something first.' };
  const { data, error } = await db.from('sd_notes').insert({ shot_id: shotId, ...row }).select('id').single();
  if (error) return { message: error.message };
  revalidatePath(`/shot/${shotId}`);
  return { ok: true, id: data.id as string };
}

export async function updateNote(id: string, n: NoteInput): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  if (!isId(id)) return { message: 'Unknown note.' };
  const row = noteRow(n);
  if (!row.body) return { message: 'A note can’t be empty. Delete it instead.' };
  const { data, error } = await db.from('sd_notes').update(row).eq('id', id).select('shot_id').maybeSingle();
  if (error || !data) return { message: error?.message ?? 'Only the author can edit a note.' };
  revalidatePath(`/shot/${data.shot_id}`);
  return { ok: true };
}

export async function deleteNote(id: string): Promise<Result> {
  const { db } = await session();
  if (!db) return DEMO;
  if (!isId(id)) return { message: 'Unknown note.' };
  const { data, error } = await db.from('sd_notes').delete().eq('id', id).select('shot_id').maybeSingle();
  if (error || !data) return { message: error?.message ?? 'Could not delete this note.' };
  revalidatePath(`/shot/${data.shot_id}`);
  return { ok: true };
}

/** Emails the sender of a pack when it has been decided on, unless they turned that off. */
async function tellSubmitter(db: NonNullable<Awaited<ReturnType<typeof session>>['db']>, packId: string, approved: boolean, note: string) {
  const { hasServiceRole, supabaseAdmin } = await import('@northem/core/supabase/admin');
  if (!hasServiceRole()) return;
  const { data: pack } = await db.from('sd_packs').select('submitted_by, film:sd_films(id, title, year), shots:sd_shots(count)').eq('id', packId).maybeSingle();
  if (!pack) return;
  const { data } = await supabaseAdmin().auth.admin.getUserById(pack.submitted_by as string);
  const user = data.user;
  if (!user?.email || user.user_metadata?.sd_review_mail === false) return;
  const film = pack.film as unknown as { id: string; title: string; year: number | null } | null;
  const n = (pack.shots as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
  const h = await headers();
  const base = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host') ?? 'sd.northem.group'}`;
  const name = film ? `${film.title}${film.year ? ` (${film.year})` : ''}` : 'your film';
  const { sendMail, noticeMail } = await import('@northem/core/mail');
  const mail = noticeMail({
    brand: 'Stillroom',
    title: approved ? `Your stills from ${name} are in the library` : `Your pack for ${name} needs another look`,
    paragraphs: approved
      ? [`A reviewer approved the ${n} ${n === 1 ? 'still' : 'stills'} you sent. They are in the public library now, searchable by everyone.`, ...(note ? [`Note from the reviewer: “${note}”`] : []), 'Thank you for adding to it.']
      : [`A reviewer couldn’t approve the pack you sent for ${name}.`, `Why: “${note}”`, 'Fix what they mention and send it again. The guidelines say what reviewers look for.'],
    cta: approved && film ? { label: 'See the film', url: `${base}/films/${film.id}` } : { label: 'Open your submissions', url: `${base}/submissions` },
    foot: 'You get this because you sent a pack to Stillroom. Turn these emails off on your account page.',
  });
  await sendMail({ to: user.email, ...mail });
}

/** Turns a collection's share link on (a fresh random token) or off. Owner only, by RLS. */
export async function setShareLink(collectionId: string, on: boolean): Promise<Result> {
  const { db, me } = await session();
  if (!db) return on ? { ok: true, id: 'demo-share-link-000001' } : { ok: true };
  if (!isId(collectionId)) return { message: 'Unknown collection.' };
  const token = on ? Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64url') : null;
  const { data, error } = await db.from('sd_collections').update({ share_token: token }).eq('id', collectionId).eq('owner_id', me.id).select('id').maybeSingle();
  if (error || !data) return { message: error?.message ?? 'Only the owner can share a collection.' };
  revalidatePath(`/collections/${collectionId}`);
  return { ok: true, id: token ?? undefined };
}
