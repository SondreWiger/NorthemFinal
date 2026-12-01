'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { getSession } from '@northem/core/session';
import { INV_CONDITIONS, INV_POWER, parseScan, type InvCondition, type InvItemRow, type InvPower } from '@northem/core/inventory';

// Every write runs as the signed-in person, so row-level security and the
// inventory functions in Postgres decide what is allowed. Pages get the
// outcome back as ?msg=.

const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? '').trim().slice(0, max);
const num = (fd: FormData, k: string) => { const v = str(fd, k, 20); return v === '' ? null : Number(v); };
const go = (path: string, msg?: string): never => redirect(`${path}${msg ? `${path.includes('?') ? '&' : '?'}msg=${encodeURIComponent(msg)}` : ''}`);
const cleanName = (n: string) => n.normalize('NFKD').replace(/[^\w.-]+/g, '-').slice(-80) || 'photo';
const friendly = (m: string) =>
  m.includes('row-level') || m.includes('permission') ? 'You need the "Manage gear inventory" permission for that.'
  : m.includes('inv_no_double_booking') ? 'Some of that gear is already booked for those dates.'
  : m.includes('duplicate key') && m.includes('code') ? 'That code is taken. Pick another item number.'
  : m.includes('inv_items_org_id_kit_code_fkey') ? 'That kit does not exist.'
  : m.includes('violates foreign key') && m.includes('inv_items') ? 'Move or delete the items in it first.'
  : m.includes('inv_log_kind_check') ? 'Run the latest database update (0014) first.'
  : m;

async function gear() {
  const s = await getSession();
  if (!s || !s.role || !s.atLeast('crew')) redirect('/no-access');
  return { s, db: await supabaseServer(), manage: s.can('inventory.manage') };
}

function coords(fd: FormData, prefix = '') {
  const lat = num(fd, `${prefix}lat`), lng = num(fd, `${prefix}lng`), acc = num(fd, 'accuracy');
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, acc: acc != null && Number.isFinite(acc) ? acc : null } : null;
}

async function uploadPhotos(db: Awaited<ReturnType<typeof supabaseServer>>, orgId: string, itemId: string, files: File[], caption: string | null, userId: string) {
  let n = 0;
  for (const f of files.slice(0, 12)) {
    if (!f.type.startsWith('image/')) continue;
    if (f.size > 15 * 1024 * 1024) throw new Error(`${f.name} is over 15 MB.`);
    const path = `${orgId}/${itemId}/${randomUUID()}-${cleanName(f.name)}`;
    const { error } = await db.storage.from('inventory').upload(path, f, { contentType: f.type });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    const { error: e2 } = await db.from('inv_images').insert({ item_id: itemId, storage_path: path, caption, uploaded_by: userId });
    if (e2) { await db.storage.from('inventory').remove([path]); throw new Error(friendly(e2.message)); }
    n++;
  }
  return n;
}
const filesOf = (fd: FormData, k = 'photos') => fd.getAll(k).filter((f): f is File => f instanceof File && f.size > 0);

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

function itemFields(fd: FormData) {
  const tags = str(fd, 'tags', 400).split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  const condition = str(fd, 'condition', 10) as InvCondition;
  return {
    name: str(fd, 'name', 200), brand: str(fd, 'brand', 80) || null, model: str(fd, 'model', 120) || null,
    serial: str(fd, 'serial', 120) || null, description: str(fd, 'description', 4000) || null, tags,
    condition: INV_CONDITIONS.includes(condition) ? condition : 'good',
    value_nok: num(fd, 'value_nok'), purchased_at: str(fd, 'purchased_at', 10) || null, warranty_until: str(fd, 'warranty_until', 10) || null,
    project_id: str(fd, 'project_id', 40) || null,
    ...(fd.has('power') ? { power: INV_POWER.includes(str(fd, 'power', 10) as InvPower) ? str(fd, 'power', 10) : 'none' } : {}),
  };
}

export async function createItem(fd: FormData) {
  const { s, db, manage } = await gear();
  if (!manage) go('/inventory/new', 'You need the "Manage gear inventory" permission to add gear.');
  const kit = num(fd, 'kit_code') ?? 0, cat = num(fd, 'category_code') ?? 9;
  const copies = Math.min(Math.max(num(fd, 'copies') ?? 1, 1), 20);
  const f = itemFields(fd);
  if (!f.name) go('/inventory/new', 'Give it a name.');
  let first = num(fd, 'item_no');
  const made: { id: string; code: string }[] = [];
  for (let i = 0; i < copies; i++) {
    let no = i === 0 && first != null ? first : null;
    if (no == null) {
      const { data } = await db.rpc('inv_next_item_no', { p_org: s.org.id, p_kit: kit, p_category: cat });
      no = data as number | null;
      if (no == null) go('/inventory/new', `Kit ${String(kit).padStart(2, '0')} has no free numbers left in that category.`);
    }
    const { data, error } = await db.from('inv_items').insert({
      ...f, name: copies > 1 ? `${f.name} #${i + 1}` : f.name, org_id: s.org.id, kit_code: kit, category_code: cat, item_no: no, created_by: s.userId,
    }).select('id, code').single();
    if (error) go('/inventory/new', friendly(error.message));
    made.push(data as { id: string; code: string });
    first = null;
  }
  const photos = filesOf(fd);
  if (photos.length) {
    try { await uploadPhotos(db, s.org.id, made[0].id, photos, null, s.userId); }
    catch (e) { go(`/inventory/${made[0].code}`, (e as Error).message); }
  }
  revalidatePath('/inventory');
  if (made.length > 1) go(`/inventory/labels?codes=${made.map((m) => m.code).join(',')}`, `Added ${made.length} items. Print their labels.`);
  go(`/inventory/${made[0].code}`, 'Added. Print its label next.');
}

export async function updateItem(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40), code = str(fd, 'code', 5);
  const f = itemFields(fd);
  const kit = num(fd, 'kit_code'), cat = num(fd, 'category_code'), no = num(fd, 'item_no');
  const patch: Record<string, unknown> = { ...f };
  if (!f.name) go(`/inventory/${code}?edit=1`, 'Give it a name.');
  if (kit != null) patch.kit_code = kit;
  if (cat != null) patch.category_code = cat;
  if (no != null) patch.item_no = no;
  const { data, error } = await db.from('inv_items').update(patch).eq('id', id).eq('org_id', s.org.id).select('code').maybeSingle();
  if (error) go(`/inventory/${code}?edit=1`, friendly(error.message));
  if (!data) go(`/inventory/${code}`, 'You need the "Manage gear inventory" permission to edit gear.');
  const next = (data as { code: string }).code;
  revalidatePath('/inventory');
  go(`/inventory/${next}`, next !== code ? `New code ${next}. Print a new label and stick it over the old one.` : 'Saved.');
}

export async function setItemState(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40), code = str(fd, 'code', 5), state = str(fd, 'state', 10);
  if (!['in', 'repair', 'lost', 'retired'].includes(state)) go(`/inventory/${code}`, 'Unknown status.');
  const { data, error } = await db.from('inv_items').update({ state }).eq('id', id).eq('org_id', s.org.id).select('id').maybeSingle();
  if (error || !data) go(`/inventory/${code}`, error ? friendly(error.message) : 'Only inventory managers can do that.');
  revalidatePath('/inventory');
  go(`/inventory/${code}`, state === 'retired' ? 'Retired. It stays in the log but leaves the lists.' : 'Status changed.');
}

export async function deleteItem(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40), code = str(fd, 'code', 5);
  const { data: imgs } = await db.from('inv_images').select('storage_path').eq('item_id', id);
  const { data, error } = await db.from('inv_items').delete().eq('id', id).eq('org_id', s.org.id).select('id').maybeSingle();
  if (error || !data) go(`/inventory/${code}`, error ? friendly(error.message) : 'Only inventory managers can delete gear.');
  const paths = ((imgs as { storage_path: string }[]) ?? []).map((i) => i.storage_path);
  if (paths.length) await db.storage.from('inventory').remove(paths);
  revalidatePath('/inventory');
  go('/inventory', `Deleted ${code}.`);
}

export async function assignProject(fd: FormData) {
  const { s, db } = await gear();
  const ids = fd.getAll('item').map(String).filter(Boolean).slice(0, 500);
  const project = str(fd, 'project_id', 40) || null;
  const back = str(fd, 'back', 200) || '/inventory';
  if (!ids.length) go(back, 'Pick some gear first.');
  const { data, error } = await db.from('inv_items').update({ project_id: project }).in('id', ids).eq('org_id', s.org.id).select('id');
  if (error) go(back, friendly(error.message));
  revalidatePath('/inventory');
  go(back, data?.length ? `${data.length} assigned.` : 'Only inventory managers can assign gear.');
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

export async function addPhotos(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40), code = str(fd, 'code', 5);
  const photos = filesOf(fd);
  if (!photos.length) go(`/inventory/${code}`, 'Choose a photo.');
  try {
    const n = await uploadPhotos(db, s.org.id, id, photos, str(fd, 'caption', 200) || null, s.userId);
    revalidatePath(`/inventory/${code}`);
    go(`/inventory/${code}`, n ? `${n} photo${n === 1 ? '' : 's'} added.` : 'Only images can be added.');
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith('NEXT_REDIRECT')) throw e;
    go(`/inventory/${code}`, (e as Error).message);
  }
}

export async function setCover(fd: FormData) {
  const { s, db } = await gear();
  const code = str(fd, 'code', 5);
  const { data } = await db.from('inv_items').update({ cover_path: str(fd, 'path', 400) }).eq('id', str(fd, 'id', 40)).eq('org_id', s.org.id).select('id').maybeSingle();
  go(`/inventory/${code}`, data ? 'Cover photo set.' : 'Only inventory managers can change the cover.');
}

export async function deletePhoto(fd: FormData) {
  const { db } = await gear();
  const code = str(fd, 'code', 5);
  const { data } = await db.from('inv_images').delete().eq('id', str(fd, 'photo_id', 40)).select('storage_path, item_id').maybeSingle();
  const row = data as { storage_path: string; item_id: string } | null;
  if (row) {
    await db.storage.from('inventory').remove([row.storage_path]);
    await db.from('inv_items').update({ cover_path: null }).eq('id', row.item_id).eq('cover_path', row.storage_path);
  }
  go(`/inventory/${code}`, row ? 'Photo removed.' : 'You can remove your own photos; managers can remove any.');
}

// ---------------------------------------------------------------------------
// Check out, check in, reports, pins
// ---------------------------------------------------------------------------

type CheckResult = { item_id: string; code: string | null; ok: boolean; message: string | null };

export async function checkForm(fd: FormData) {
  const { db } = await gear();
  const ids = fd.getAll('item').map(String).filter(Boolean).slice(0, 500);
  const back = str(fd, 'back', 300) || '/inventory';
  const action = str(fd, 'action', 3) === 'in' ? 'in' : 'out';
  const c = coords(fd);
  const condition = str(fd, 'condition', 10);
  if (!ids.length) go(back, 'Pick some gear first.');
  const { data, error } = await db.rpc('inv_check', {
    p_items: ids, p_action: action, p_booking: str(fd, 'booking_id', 40) || null, p_holder: str(fd, 'holder_id', 40) || null,
    p_holder_note: str(fd, 'holder_note', 200) || null, p_note: str(fd, 'note', 1000) || null,
    p_condition: INV_CONDITIONS.includes(condition as InvCondition) ? condition : null,
    p_lat: c?.lat ?? null, p_lng: c?.lng ?? null, p_accuracy: c?.acc ?? null,
  });
  if (error) go(back, friendly(error.message));
  const rows = (data as CheckResult[]) ?? [];
  const bad = rows.filter((r) => !r.ok);
  revalidatePath('/inventory', 'layout');
  go(back, bad.length
    ? `${rows.length - bad.length} of ${rows.length} done. ${bad.slice(0, 4).map((r) => `${r.code ?? '?'}: ${r.message}`).join(' ')}`
    : `${rows.length === 1 ? 'Checked' : `${rows.length} items checked`} ${action}.`);
}

export async function report(fd: FormData) {
  const { db } = await gear();
  const code = str(fd, 'code', 5);
  const condition = str(fd, 'condition', 10);
  const { error } = await db.rpc('inv_report', {
    p_item: str(fd, 'id', 40), p_kind: str(fd, 'kind', 10), p_note: str(fd, 'note', 2000) || null,
    p_condition: INV_CONDITIONS.includes(condition as InvCondition) ? condition : null,
  });
  const photos = filesOf(fd);
  if (!error && photos.length) {
    const s = (await getSession())!;
    try { await uploadPhotos(db, s.org.id, str(fd, 'id', 40), photos, str(fd, 'note', 200) || 'Damage', s.userId); } catch { /* the report stands */ }
  }
  revalidatePath(`/inventory/${code}`);
  go(`/inventory/${code}`, error ? friendly(error.message) : 'Logged.');
}

export async function pinLocation(fd: FormData) {
  const { db } = await gear();
  const code = str(fd, 'code', 5);
  const c = coords(fd, 'pin-') ?? coords(fd);
  if (!c) go(`/inventory/${code}`, 'Click the map or share your location first.');
  const { error } = await db.from('inv_sightings').insert({
    item_id: str(fd, 'id', 40), lat: c!.lat, lng: c!.lng, accuracy_m: c!.acc, label: str(fd, 'label', 120) || null, source: 'manual',
  });
  revalidatePath(`/inventory/${code}`);
  go(`/inventory/${code}`, error ? friendly(error.message) : 'Location pinned.');
}

// ---------------------------------------------------------------------------
// Scanner (called from the client)
// ---------------------------------------------------------------------------

export type ScanHit =
  | { kind: 'item'; item: Pick<InvItemRow, 'id' | 'code' | 'name' | 'status' | 'state' | 'kit_code' | 'kit_name' | 'category_name' | 'holder_name' | 'current_booking_title' | 'next_booking_starts' | 'project_title' | 'condition'> }
  | { kind: 'kit'; kit: { code: number; name: string }; items: { id: string; code: string; name: string; status: string; state: string }[] }
  | { kind: 'none'; raw: string };

export async function lookupScan(raw: string): Promise<ScanHit> {
  const { s, db } = await gear();
  const p = parseScan(String(raw).slice(0, 300));
  if (!p) return { kind: 'none', raw };
  if (p.kind === 'item') {
    const { data } = await db.from('inv_items_v')
      .select('id, code, name, status, state, kit_code, kit_name, category_name, holder_name, current_booking_title, next_booking_starts, project_title, condition')
      .eq('org_id', s.org.id).eq('code', p.code).maybeSingle();
    return data ? { kind: 'item', item: data as Extract<ScanHit, { kind: 'item' }>['item'] } : { kind: 'none', raw };
  }
  const [{ data: kit }, { data: items }] = await Promise.all([
    db.from('inv_kits').select('code, name').eq('org_id', s.org.id).eq('code', p.kit).maybeSingle(),
    db.from('inv_items_v').select('id, code, name, status, state').eq('org_id', s.org.id).eq('kit_code', p.kit).neq('state', 'retired').order('code'),
  ]);
  return kit ? { kind: 'kit', kit: kit as { code: number; name: string }, items: (items as { id: string; code: string; name: string; status: string; state: string }[]) ?? [] } : { kind: 'none', raw };
}

export async function scanCheck(input: { ids: string[]; action: 'out' | 'in'; holder?: string | null; holderNote?: string | null; booking?: string | null; lat?: number | null; lng?: number | null; acc?: number | null }) {
  const { db } = await gear();
  const { data, error } = await db.rpc('inv_check', {
    p_items: input.ids.slice(0, 500), p_action: input.action === 'in' ? 'in' : 'out', p_booking: input.booking || null,
    p_holder: input.holder || null, p_holder_note: input.holderNote || null, p_lat: input.lat ?? null, p_lng: input.lng ?? null, p_accuracy: input.acc ?? null,
  });
  revalidatePath('/inventory', 'layout');
  if (error) return { error: friendly(error.message), results: [] as CheckResult[] };
  return { error: null, results: (data as CheckResult[]) ?? [] };
}

export async function scanPin(input: { ids: string[]; lat: number; lng: number; acc?: number | null; label?: string | null }) {
  const { db } = await gear();
  const rows = input.ids.slice(0, 200).map((id) => ({ item_id: id, lat: input.lat, lng: input.lng, accuracy_m: input.acc ?? null, label: input.label || null, source: 'scan' }));
  const { error } = await db.from('inv_sightings').insert(rows);
  revalidatePath('/inventory', 'layout');
  return { error: error ? friendly(error.message) : null, count: error ? 0 : rows.length };
}

export async function scanAudit(input: { kit: number; found: string[]; lat?: number | null; lng?: number | null }) {
  const { s, db } = await gear();
  const { data, error } = await db.rpc('inv_audit', { p_org: s.org.id, p_kit: input.kit, p_found: input.found.slice(0, 500), p_lat: input.lat ?? null, p_lng: input.lng ?? null });
  revalidatePath('/inventory', 'layout');
  if (error) return { error: friendly(error.message), found: 0, missing: 0, missingCodes: [] as string[] };
  const r = ((data as { found_count: number; missing_count: number; missing_codes: string[] }[]) ?? [])[0];
  return { error: null, found: r?.found_count ?? 0, missing: r?.missing_count ?? 0, missingCodes: r?.missing_codes ?? [] };
}

// ---------------------------------------------------------------------------
// Kits, categories, places
// ---------------------------------------------------------------------------

export async function saveKit(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40);
  const code = num(fd, 'code');
  const color = str(fd, 'color', 7);
  const row = {
    org_id: s.org.id, code, name: str(fd, 'name', 80), description: str(fd, 'description', 1000) || null,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : null, home_place_id: str(fd, 'home_place_id', 40) || null,
  };
  if (code == null || code < 0 || code > 99 || !row.name) go('/inventory/kits', 'A kit needs a number from 00 to 99 and a name.');
  const q = id ? db.from('inv_kits').update(row).eq('id', id).eq('org_id', s.org.id) : db.from('inv_kits').insert(row);
  const { data, error } = await q.select('code').maybeSingle();
  if (error) go('/inventory/kits', error.message.includes('duplicate') ? `Kit ${String(code).padStart(2, '0')} already exists.` : friendly(error.message));
  if (!data) go('/inventory/kits', 'Only inventory managers can change kits.');
  revalidatePath('/inventory', 'layout');
  go(`/inventory/kits/${String(code).padStart(2, '0')}`, id ? 'Kit saved. If its number changed, reprint its labels.' : 'Kit made.');
}

export async function deleteKit(fd: FormData) {
  const { s, db } = await gear();
  const { data, error } = await db.from('inv_kits').delete().eq('id', str(fd, 'id', 40)).eq('org_id', s.org.id).select('id').maybeSingle();
  if (error) go(`/inventory/kits/${str(fd, 'code', 2)}`, friendly(error.message));
  revalidatePath('/inventory', 'layout');
  go('/inventory/kits', data ? 'Kit deleted.' : 'Only inventory managers can delete kits.');
}

export async function saveCategories(fd: FormData) {
  const { s, db } = await gear();
  const rows = Array.from({ length: 10 }, (_, code) => ({ org_id: s.org.id, code, name: str(fd, `name-${code}`, 40), icon: str(fd, `icon-${code}`, 4) || null }))
    .filter((r) => r.name);
  const { error } = await db.from('inv_categories').upsert(rows, { onConflict: 'org_id,code' });
  revalidatePath('/inventory', 'layout');
  go('/inventory/settings', error ? friendly(error.message) : 'Categories saved.');
}

export async function savePlace(fd: FormData) {
  const { s, db } = await gear();
  const c = coords(fd, 'pin-') ?? coords(fd);
  if (!c) go('/inventory/settings', 'Click the map to place it.');
  const { error } = await db.from('inv_places').insert({
    org_id: s.org.id, name: str(fd, 'name', 80) || 'Place', address: str(fd, 'address', 200) || null,
    lat: c!.lat, lng: c!.lng, radius_m: Math.min(Math.max(num(fd, 'radius_m') ?? 150, 10), 20000), is_base: fd.get('is_base') === 'on',
  });
  revalidatePath('/inventory', 'layout');
  go('/inventory/settings', error ? friendly(error.message) : 'Place added. Pins inside it get its name.');
}

export async function deletePlace(fd: FormData) {
  const { s, db } = await gear();
  const { error } = await db.from('inv_places').delete().eq('id', str(fd, 'id', 40)).eq('org_id', s.org.id);
  go('/inventory/settings', error ? friendly(error.message) : 'Place removed.');
}

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

async function expandKits(db: Awaited<ReturnType<typeof supabaseServer>>, orgId: string, fd: FormData) {
  const ids = new Set(fd.getAll('item').map(String).filter(Boolean));
  const kits = fd.getAll('kit').map((k) => Number(k)).filter((k) => Number.isInteger(k));
  if (kits.length) {
    const { data } = await db.from('inv_items').select('id').eq('org_id', orgId).in('kit_code', kits).in('state', ['in', 'out']);
    for (const r of (data as { id: string }[]) ?? []) ids.add(r.id);
  }
  return [...ids].slice(0, 500);
}

export async function createBooking(fd: FormData) {
  const { s, db } = await gear();
  const starts = str(fd, 'starts_at', 40), ends = str(fd, 'ends_at', 40);
  const back = `/inventory/bookings/new?start=${encodeURIComponent(starts)}&end=${encodeURIComponent(ends)}`;
  if (!starts || !ends || new Date(ends) <= new Date(starts)) go(back, 'The booking must end after it starts.');
  const ids = await expandKits(db, s.org.id, fd);
  const { data: clash } = ids.length ? await db.rpc('inv_conflicts', { p_items: ids, p_start: starts, p_end: ends }) : { data: [] };
  const clashes = (clash as { code: string; booking_title: string }[]) ?? [];
  const skipClashes = fd.get('skip_conflicts') === 'on';
  if (clashes.length && !skipClashes) go(back, `Already booked: ${clashes.slice(0, 6).map((c) => `${c.code} (${c.booking_title})`).join(', ')}.`);
  const clashIds = new Set((clash as { item_id: string }[] ?? []).map((c) => c.item_id));
  const { data: b, error } = await db.from('inv_bookings').insert({
    org_id: s.org.id, title: str(fd, 'title', 160) || 'Booking', project_id: str(fd, 'project_id', 40) || null,
    starts_at: starts, ends_at: ends, status: fd.get('hold') === 'on' ? 'hold' : 'confirmed', booked_by: s.userId,
    contact_id: str(fd, 'contact_id', 40) || s.userId, notes: str(fd, 'notes', 2000) || null,
  }).select('id').single();
  if (error) go(back, friendly(error.message));
  const id = (b as { id: string }).id;
  const rows = ids.filter((i) => !clashIds.has(i)).map((item_id) => ({ booking_id: id, item_id }));
  if (rows.length) {
    const { error: e2 } = await db.from('inv_booking_items').insert(rows);
    if (e2) { await db.from('inv_bookings').delete().eq('id', id); go(back, friendly(e2.message)); }
  }
  revalidatePath('/inventory', 'layout');
  go(`/inventory/bookings/${id}`, `Booked ${rows.length} item${rows.length === 1 ? '' : 's'}.${clashIds.size ? ` Skipped ${clashIds.size} already booked.` : ''}`);
}

export async function updateBooking(fd: FormData) {
  const { db } = await gear();
  const id = str(fd, 'id', 40);
  const patch: Record<string, unknown> = {};
  for (const k of ['title', 'notes'] as const) if (fd.has(k)) patch[k] = str(fd, k, k === 'title' ? 160 : 2000) || (k === 'title' ? 'Booking' : null);
  if (fd.has('project_id')) patch.project_id = str(fd, 'project_id', 40) || null;
  if (fd.has('contact_id')) patch.contact_id = str(fd, 'contact_id', 40) || null;
  if (str(fd, 'starts_at', 40)) patch.starts_at = str(fd, 'starts_at', 40);
  if (str(fd, 'ends_at', 40)) patch.ends_at = str(fd, 'ends_at', 40);
  const status = str(fd, 'status', 12);
  if (['hold', 'confirmed', 'cancelled', 'returned'].includes(status)) patch.status = status;
  const { data, error } = await db.from('inv_bookings').update(patch).eq('id', id).select('id').maybeSingle();
  revalidatePath('/inventory', 'layout');
  go(`/inventory/bookings/${id}`, error ? friendly(error.message) : data ? 'Saved.' : 'Only the person who booked it or an inventory manager can change it.');
}

export async function addToBooking(fd: FormData) {
  const { s, db } = await gear();
  const id = str(fd, 'id', 40);
  const ids = new Set(await expandKits(db, s.org.id, fd));
  for (const raw of str(fd, 'codes', 2000).split(/[\s,;]+/).filter(Boolean)) {
    const p = parseScan(raw);
    if (p?.kind === 'item') {
      const { data } = await db.from('inv_items').select('id').eq('org_id', s.org.id).eq('code', p.code).maybeSingle();
      if (data) ids.add((data as { id: string }).id);
    } else if (p?.kind === 'kit') {
      const { data } = await db.from('inv_items').select('id').eq('org_id', s.org.id).eq('kit_code', p.kit).in('state', ['in', 'out']);
      for (const r of (data as { id: string }[]) ?? []) ids.add(r.id);
    }
  }
  if (!ids.size) go(`/inventory/bookings/${id}`, 'No gear found for those codes.');
  let added = 0; const skipped: string[] = [];
  for (const item_id of ids) {
    const { error } = await db.from('inv_booking_items').insert({ booking_id: id, item_id });
    if (!error) added++;
    else if (!error.message.includes('duplicate')) skipped.push(error.message.includes('inv_no_double_booking') ? 'booked elsewhere' : friendly(error.message));
  }
  revalidatePath('/inventory', 'layout');
  go(`/inventory/bookings/${id}`, `Added ${added}.${skipped.length ? ` ${skipped.length} could not be added (${[...new Set(skipped)].join(', ')}).` : ''}`);
}

export async function removeFromBooking(fd: FormData) {
  const { db } = await gear();
  const id = str(fd, 'id', 40);
  const { data } = await db.from('inv_booking_items').delete().eq('booking_id', id).eq('item_id', str(fd, 'item_id', 40)).select('item_id');
  revalidatePath('/inventory', 'layout');
  go(`/inventory/bookings/${id}`, data?.length ? 'Removed.' : 'Only the person who booked it or an inventory manager can change it.');
}

export async function deleteBooking(fd: FormData) {
  const { db } = await gear();
  const id = str(fd, 'id', 40);
  const { data, error } = await db.from('inv_bookings').delete().eq('id', id).select('id').maybeSingle();
  if (error || !data) go(`/inventory/bookings/${id}`, error ? friendly(error.message) : 'Gear on this booking is out. Check it in or cancel instead.');
  revalidatePath('/inventory', 'layout');
  go('/inventory/bookings', 'Booking deleted.');
}

// ---------------------------------------------------------------------------
// Bulk import: one item per line, comma or tab separated.
//   kit, category, item, name, brand, model, serial, value
// item may be blank (next free number).
// ---------------------------------------------------------------------------

export async function importItems(fd: FormData) {
  const { s, db, manage } = await gear();
  if (!manage) go('/inventory/import', 'You need the "Manage gear inventory" permission to import.');
  const lines = str(fd, 'rows', 200_000).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const makeKits = fd.get('make_kits') === 'on';
  const { data: kitRows } = await db.from('inv_kits').select('code').eq('org_id', s.org.id);
  const kits = new Set(((kitRows as { code: number }[]) ?? []).map((k) => k.code));
  let ok = 0; const errors: string[] = [];
  for (const [n, line] of lines.slice(0, 2000).entries()) {
    const cols = line.split(line.includes('\t') ? '\t' : ',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (n === 0 && /^kit$/i.test(cols[0])) continue;   // header row
    const [k, c, i, name, brand, model, serial, value] = cols;
    const kit = Number(k), cat = Number(c);
    if (!Number.isInteger(kit) || kit < 0 || kit > 99 || !Number.isInteger(cat) || cat < 0 || cat > 9 || !name) { errors.push(`line ${n + 1}: needs kit, category and name`); continue; }
    if (!kits.has(kit)) {
      if (!makeKits) { errors.push(`line ${n + 1}: kit ${String(kit).padStart(2, '0')} does not exist`); continue; }
      const { error } = await db.from('inv_kits').insert({ org_id: s.org.id, code: kit, name: `Kit ${String(kit).padStart(2, '0')}` });
      if (error) { errors.push(`line ${n + 1}: ${friendly(error.message)}`); continue; }
      kits.add(kit);
    }
    let no = i === '' || i == null ? null : Number(i);
    if (no == null) {
      const { data } = await db.rpc('inv_next_item_no', { p_org: s.org.id, p_kit: kit, p_category: cat });
      no = data as number | null;
    }
    if (no == null || !Number.isInteger(no) || no < 0 || no > 99) { errors.push(`line ${n + 1}: no free item number`); continue; }
    const { error } = await db.from('inv_items').insert({
      org_id: s.org.id, kit_code: kit, category_code: cat, item_no: no, name: name.slice(0, 200), brand: brand || null, model: model || null,
      serial: serial || null, value_nok: value && !Number.isNaN(Number(value.replace(/\s/g, ''))) ? Number(value.replace(/\s/g, '')) : null, created_by: s.userId,
    });
    if (error) errors.push(`line ${n + 1}: ${friendly(error.message)}`); else ok++;
  }
  revalidatePath('/inventory', 'layout');
  go('/inventory/import', `Imported ${ok} item${ok === 1 ? '' : 's'}.${errors.length ? ` ${errors.length} skipped: ${errors.slice(0, 5).join('; ')}${errors.length > 5 ? '…' : ''}` : ''}`);
}

// ---------------------------------------------------------------------------
// Add-gear wizard (called from the client, step by step)
// ---------------------------------------------------------------------------

/** The code the next item in this kit and category would get. */
export async function wizardNextCode(kit: number, category: number) {
  const { s, db } = await gear();
  const { data } = await db.rpc('inv_next_item_no', { p_org: s.org.id, p_kit: kit, p_category: category });
  const no = data as number | null;
  return no == null ? null : `${String(kit).padStart(2, '0')}${category}${String(no).padStart(2, '0')}`;
}

/**
 * Makes the item (and the kit, when the wizard asked for a new one) and
 * uploads the photos. Returns the new codes instead of redirecting, so the
 * wizard can offer "add another" and print the whole batch.
 */
export async function wizardCreate(fd: FormData): Promise<{ ok: true; codes: string[]; id: string } | { ok: false; error: string }> {
  const { s, db, manage } = await gear();
  if (!manage) return { ok: false, error: 'You need the "Manage gear inventory" permission to add gear. Ask an admin.' };
  let kit = num(fd, 'kit_code');
  const cat = num(fd, 'category_code') ?? 9;
  const newKitName = str(fd, 'new_kit_name', 80);
  if (newKitName) {
    const { data: used } = await db.from('inv_kits').select('code').eq('org_id', s.org.id);
    const taken = new Set(((used as { code: number }[]) ?? []).map((k) => k.code));
    const want = num(fd, 'new_kit_code');
    const code = want != null && !taken.has(want) ? want : Array.from({ length: 99 }, (_, i) => i + 1).find((n) => !taken.has(n));
    if (code == null) return { ok: false, error: 'All 100 kit numbers are taken.' };
    const { error } = await db.from('inv_kits').insert({ org_id: s.org.id, code, name: newKitName });
    if (error) return { ok: false, error: friendly(error.message) };
    kit = code;
  }
  if (kit == null) return { ok: false, error: 'Pick a kit.' };
  const f = itemFields(fd);
  if (!f.name) return { ok: false, error: 'Give it a name.' };
  const copies = Math.min(Math.max(num(fd, 'copies') ?? 1, 1), 20);
  const made: { id: string; code: string }[] = [];
  for (let i = 0; i < copies; i++) {
    const { data: no } = await db.rpc('inv_next_item_no', { p_org: s.org.id, p_kit: kit, p_category: cat });
    if (no == null) return { ok: false, error: `Kit ${String(kit).padStart(2, '0')} has no free numbers left in that category.` };
    const { data, error } = await db.from('inv_items').insert({
      ...f, name: copies > 1 ? `${f.name} #${i + 1}` : f.name, org_id: s.org.id, kit_code: kit, category_code: cat, item_no: no as number, created_by: s.userId,
      parent_id: str(fd, 'parent_id', 40) || null,
    }).select('id, code').single();
    if (error) return { ok: false, error: friendly(error.message) };
    made.push(data as { id: string; code: string });
  }
  const photos = filesOf(fd);
  if (photos.length) {
    try { await uploadPhotos(db, s.org.id, made[0].id, photos, null, s.userId); }
    catch (e) { return { ok: false, error: `Added ${made.map((m) => m.code).join(', ')}, but the photos failed: ${(e as Error).message}` }; }
  }
  revalidatePath('/inventory', 'layout');
  return { ok: true, codes: made.map((m) => m.code), id: made[0].id };
}

// ---------------------------------------------------------------------------
// Labels: remember what has been printed, so "only new ones" works.
// ---------------------------------------------------------------------------

export async function markLabelsPrinted(fd: FormData) {
  const { s, db } = await gear();
  const ids = fd.getAll('item').map(String).filter(Boolean).slice(0, 2000);
  const back = str(fd, 'back', 2000) || '/inventory/labels';
  if (!ids.length) go(back, 'Nothing to mark.');
  const { error } = await db.rpc('inv_mark_labels_printed', { p_org: s.org.id, p_items: ids });
  revalidatePath('/inventory', 'layout');
  go(back, error ? friendly(error.message) : `Marked ${ids.length} label${ids.length === 1 ? '' : 's'} as printed.`);
}

// ---------------------------------------------------------------------------
// Sets: items inside items (a DJI Mic 2 holding its transmitters).
// ---------------------------------------------------------------------------

export async function addToSet(fd: FormData) {
  const { s, db } = await gear();
  const parent = str(fd, 'parent_id', 40);
  const back = str(fd, 'back', 400) || '/inventory';
  const codes = str(fd, 'codes', 2000).split(/[\s,;]+/).map((raw) => parseScan(raw)).flatMap((p) => (p?.kind === 'item' ? [p.code] : []));
  if (!codes.length) go(back, 'Type or scan the codes of the items that go in it.');
  let added = 0; const problems: string[] = [];
  for (const code of codes) {
    const { data, error } = await db.from('inv_items').update({ parent_id: parent }).eq('org_id', s.org.id).eq('code', code).select('id');
    if (error) problems.push(`${code}: ${friendly(error.message)}`);
    else if (!data?.length) problems.push(`${code}: not found`);
    else added++;
  }
  revalidatePath('/inventory', 'layout');
  go(back, `${added ? `Put ${added} item${added === 1 ? '' : 's'} in the set.` : 'Nothing added.'}${problems.length ? ` ${problems.join('; ')}.` : ''}`);
}

export async function removeFromSet(fd: FormData) {
  const { db } = await gear();
  const back = str(fd, 'back', 400) || '/inventory';
  const { data, error } = await db.from('inv_items').update({ parent_id: null }).eq('id', str(fd, 'id', 40)).select('id');
  revalidatePath('/inventory', 'layout');
  go(back, error ? friendly(error.message) : data?.length ? 'Taken out of the set.' : 'You need the "Manage gear inventory" permission for that.');
}

// ---------------------------------------------------------------------------
// Charging
// ---------------------------------------------------------------------------

export async function markCharged(fd: FormData) {
  const { s, db } = await gear();
  const ids = fd.getAll('item').map(String).filter(Boolean).slice(0, 2000);
  const back = str(fd, 'back', 400) || '/inventory/charging';
  if (!ids.length) go(back, 'Tick what you charged first.');
  const { data, error } = await db.rpc('inv_mark_charged', { p_org: s.org.id, p_items: ids, p_note: str(fd, 'note', 300) || null });
  revalidatePath('/inventory', 'layout');
  const n = (data as number | null) ?? 0;
  go(back, error ? friendly(error.message) : n ? `Marked ${n} as charged.` : 'None of those have a battery. Set Power on the item first.');
}

export async function setPower(fd: FormData) {
  const { db } = await gear();
  const back = str(fd, 'back', 400) || '/inventory';
  const power = str(fd, 'power', 10) as InvPower;
  if (!INV_POWER.includes(power)) go(back, 'Unknown power type.');
  const ids = fd.getAll('item').map(String).filter(Boolean).slice(0, 1000);
  const { data, error } = await db.from('inv_items').update({ power }).in('id', ids).select('id');
  revalidatePath('/inventory', 'layout');
  go(back, error ? friendly(error.message) : data?.length ? `Updated ${data.length}.` : 'You need the "Manage gear inventory" permission for that.');
}

export async function saveChargeSettings(fd: FormData) {
  const { s, db } = await gear();
  const emails = str(fd, 'remind_emails', 2000).split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)).slice(0, 30);
  const { error } = await db.from('inv_settings').upsert({
    org_id: s.org.id,
    charge_day: Math.min(Math.max(num(fd, 'charge_day') ?? 7, 0), 7),
    stale_days: Math.min(Math.max(num(fd, 'stale_days') ?? 21, 1), 365),
    remind_before_booking: fd.get('remind_before_booking') === 'on',
    remind_emails: emails, updated_at: new Date().toISOString(),
  }, { onConflict: 'org_id' });
  revalidatePath('/inventory', 'layout');
  go('/inventory/settings', error ? friendly(error.message) : 'Charging settings saved.');
}
