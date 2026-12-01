import 'server-only';
import { cache } from 'react';
import { supabaseServer } from '@northem/core/supabase/server';
import { requireMember } from '@northem/core/session';
import { redirect } from 'next/navigation';
import { DEFAULT_SETTINGS, type InvBooking, type InvCategory, type InvItemRow, type InvKit, type InvLog, type InvPlace, type InvSettings, type InvSighting } from '@northem/core/inventory';

/** Crew and up use the inventory; managers (inventory.manage) change it. */
export async function requireGear(next = '/inventory') {
  const s = await requireMember(next);
  if (!s.atLeast('crew')) redirect('/no-access');
  return { ...s, manage: s.can('inventory.manage') };
}

export const gearBasics = cache(async (orgId: string) => {
  const db = await supabaseServer();
  const [{ data: kits }, { data: cats }, { data: places }] = await Promise.all([
    db.from('inv_kits').select('*').eq('org_id', orgId).order('code'),
    db.from('inv_categories').select('*').eq('org_id', orgId).order('code'),
    db.from('inv_places').select('*').eq('org_id', orgId).order('name'),
  ]);
  return { kits: (kits as InvKit[]) ?? [], categories: (cats as InvCategory[]) ?? [], places: (places as InvPlace[]) ?? [] };
});

export const gearSettings = cache(async (orgId: string): Promise<InvSettings> => {
  const db = await supabaseServer();
  const { data } = await db.from('inv_settings').select('*').eq('org_id', orgId).maybeSingle();
  return (data as InvSettings | null) ?? { org_id: orgId, ...DEFAULT_SETTINGS };
});

export interface ItemFilter {
  q?: string; kit?: number; category?: number; status?: string; project?: string; holder?: string; limit?: number;
  kits?: number[]; categories?: number[]; needsLabel?: boolean; parent?: string; powered?: boolean;
}

export async function listItems(orgId: string, f: ItemFilter = {}) {
  const db = await supabaseServer();
  let q = db.from('inv_items_v').select('*').eq('org_id', orgId);
  if (f.kit != null) q = q.eq('kit_code', f.kit);
  if (f.category != null) q = q.eq('category_code', f.category);
  if (f.kits?.length) q = q.in('kit_code', f.kits);
  if (f.categories?.length) q = q.in('category_code', f.categories);
  if (f.needsLabel) q = q.eq('needs_label', true);
  if (f.parent) q = q.eq('parent_id', f.parent);
  if (f.powered) q = q.neq('power', 'none');
  if (f.status === 'all') { /* retired too */ }
  else if (f.status) q = f.status === 'active' ? q.neq('state', 'retired') : q.eq('status', f.status);
  else q = q.neq('state', 'retired');
  if (f.project) q = q.eq('project_id', f.project);
  if (f.holder) q = q.eq('holder_id', f.holder);
  if (f.q) {
    const t = f.q.replace(/[%,()]/g, ' ').trim();
    if (/^\d{1,5}$/.test(t)) q = q.like('code', `${t}%`);
    else if (t) q = q.or(`name.ilike.%${t}%,brand.ilike.%${t}%,model.ilike.%${t}%,serial.ilike.%${t}%,tags.cs.{${t.toLowerCase()}}`);
  }
  const { data } = await q.order('code').limit(f.limit ?? 1000);
  return (data as InvItemRow[]) ?? [];
}

export async function itemByCode(orgId: string, code: string) {
  const db = await supabaseServer();
  const { data } = await db.from('inv_items_v').select('*').eq('org_id', orgId).eq('code', code).maybeSingle();
  return data as InvItemRow | null;
}

export async function itemDetail(item: InvItemRow) {
  const db = await supabaseServer();
  const [{ data: images }, { data: log }, { data: sightings }, { data: bookings }] = await Promise.all([
    db.from('inv_images').select('*').eq('item_id', item.id).order('created_at'),
    db.from('inv_log').select('*').eq('item_id', item.id).order('at', { ascending: false }).limit(300),
    db.from('inv_sightings').select('*').eq('item_id', item.id).order('at', { ascending: false }).limit(25),
    db.from('inv_booking_items').select('active, checked_out_at, returned_at, booking:inv_bookings(*)').eq('item_id', item.id)
      .gte('ends_at', new Date(Date.now() - 30 * 864e5).toISOString()).order('starts_at').limit(40),
  ]);
  return {
    images: (images as { id: string; storage_path: string; caption: string | null; uploaded_by: string | null; created_at: string }[]) ?? [],
    log: (log as InvLog[]) ?? [],
    sightings: (sightings as InvSighting[]) ?? [],
    bookings: ((bookings as unknown as { active: boolean; checked_out_at: string | null; returned_at: string | null; booking: InvBooking | null }[]) ?? [])
      .filter((b) => b.booking).map((b) => ({ ...b.booking!, line_active: b.active, checked_out_at: b.checked_out_at, returned_at: b.returned_at })),
  };
}

/** Signed URLs for private photos, one call for the whole page. */
export async function photoUrls(paths: (string | null | undefined)[], seconds = 3600): Promise<Map<string, string>> {
  const uniq = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!uniq.length) return new Map();
  const db = await supabaseServer();
  const { data } = await db.storage.from('inventory').createSignedUrls(uniq, seconds);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}

export async function listBookings(orgId: string, opts: { from?: string; to?: string; project?: string; includeDone?: boolean } = {}) {
  const db = await supabaseServer();
  let q = db.from('inv_bookings').select('*, items:inv_booking_items(item_id, active, checked_out_at, returned_at)').eq('org_id', orgId);
  if (opts.from) q = q.gte('ends_at', opts.from);
  if (opts.to) q = q.lte('starts_at', opts.to);
  if (opts.project) q = q.eq('project_id', opts.project);
  if (!opts.includeDone) q = q.in('status', ['hold', 'confirmed', 'out']);
  const { data } = await q.order('starts_at').limit(300);
  return (data as (InvBooking & { items: { item_id: string; active: boolean; checked_out_at: string | null; returned_at: string | null }[] })[]) ?? [];
}

export async function projectsForPicker(orgId: string) {
  const db = await supabaseServer();
  const { data } = await db.from('projects').select('id, title, status').eq('org_id', orgId).neq('status', 'archived')
    .order('updated_at', { ascending: false }).limit(100);
  return (data as { id: string; title: string; status: string }[]) ?? [];
}

export async function teamForPicker(orgId: string) {
  const db = await supabaseServer();
  const { data } = await db.from('org_members').select('user_id, role, profile:profiles(display_name)').eq('org_id', orgId).eq('status', 'active');
  return ((data as unknown as { user_id: string; role: string; profile: { display_name: string | null } | null }[]) ?? [])
    .map((m) => ({ id: m.user_id, name: m.profile?.display_name || 'Unnamed', role: m.role }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function namesById(ids: (string | null | undefined)[]) {
  const uniq = [...new Set(ids.filter((v): v is string => Boolean(v)))];
  if (!uniq.length) return new Map<string, string>();
  const db = await supabaseServer();
  const { data } = await db.from('profiles').select('id, display_name').in('id', uniq);
  return new Map(((data as { id: string; display_name: string | null }[]) ?? []).map((p) => [p.id, p.display_name || 'Someone']));
}
