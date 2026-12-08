'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { hasServiceRole, supabaseAdmin } from '@northem/core/supabase/admin';
import { session } from './data';

export interface AccountState { ok?: boolean; message?: string }
const DEMO: AccountState = { message: 'This is the demo library. Connect Supabase to change your account.' };

export async function saveName(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  if (!name) return { message: 'Enter a name.' };
  const headline = String(fd.get('headline') ?? '').trim().slice(0, 120) || null;
  const { error } = await db.from('profiles').update({ display_name: name, headline }).eq('id', me.id);
  if (error) return { message: error.message };
  revalidatePath('/sd', 'layout');
  return { ok: true, message: 'Saved.' };
}

export async function changePassword(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db } = await session();
  if (!db) return DEMO;
  const password = String(fd.get('password') ?? '');
  if (password.length < 8) return { message: 'Use at least 8 characters.' };
  if (password !== String(fd.get('confirm') ?? '')) return { message: 'The two passwords don’t match.' };
  const { error } = await db.auth.updateUser({ password });
  return error ? { message: error.message } : { ok: true, message: 'Password changed for your Northem account.' };
}

/** Removes everything this person added to Stillroom. The Northem account itself stays. */
export async function deleteStillroomData(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  if (String(fd.get('confirm') ?? '').trim().toUpperCase() !== 'DELETE') return { message: 'Type DELETE to confirm.' };
  for (const [table, col] of [['sd_notes', 'author_id'], ['sd_exports', 'user_id'], ['sd_collections', 'owner_id'], ['sd_shots', 'created_by'], ['sd_films', 'created_by']] as const) {
    const { error } = await db.from(table).delete().eq(col, me.id);
    if (error) return { message: `Couldn’t finish: ${error.message}` };
  }
  // Their still files live under <user id>/ in the shots bucket.
  for (let i = 0; i < 50; i++) {
    const { data } = await db.storage.from('shots').list(me.id, { limit: 100 });
    if (!data?.length) break;
    const { error } = await db.storage.from('shots').remove(data.map((f) => `${me.id}/${f.name}`));
    if (error) return { message: `Your entries are gone, but some files weren’t: ${error.message}` };
  }
  revalidatePath('/sd', 'layout');
  redirect('/account?deleted=1');
}

/** Saves the address of a picture the browser just uploaded to avatars/<me>/. */
export async function saveAvatar(url: string | null): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  if (url && !url.includes(`/storage/v1/object/public/avatars/${me.id}/`)) return { message: 'That picture isn’t yours.' };
  const { error } = await db.from('profiles').update({ avatar_url: url }).eq('id', me.id);
  if (error) return { message: error.message };
  revalidatePath('/sd', 'layout');
  return { ok: true, message: url ? 'Picture saved.' : 'Picture removed.' };
}

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'sd.northem.group';
  return `${h.get('x-forwarded-proto') ?? 'https'}://${host}`;
}

/** Supabase mails a confirmation link to the new address (and, by default, the old one too). */
export async function changeEmail(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: 'Enter a valid email address.' };
  if (email === me.email) return { message: 'That is already your address.' };
  const { error } = await db.auth.updateUser({ email }, { emailRedirectTo: `${await origin()}/auth/callback?next=/account?email=1` });
  return error ? { message: error.message } : { ok: true, message: `Check ${email} for a confirmation link. The change applies to every Northem tool once you confirm.` };
}

export async function signOutOthers(_prev: AccountState | null): Promise<AccountState> {
  const { db } = await session();
  if (!db) return DEMO;
  const { error } = await db.auth.signOut({ scope: 'others' });
  return error ? { message: error.message } : { ok: true, message: 'Signed out everywhere else. This browser stays signed in.' };
}

/** Stored in the Northem account's metadata, read when a reviewer decides on a pack. */
export async function saveMailPrefs(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db } = await session();
  if (!db) return DEMO;
  const { error } = await db.auth.updateUser({ data: { sd_review_mail: fd.get('review_mail') === 'on' } });
  return error ? { message: error.message } : { ok: true, message: 'Saved.' };
}

/**
 * Deletes the whole Northem account: every app, not just Stillroom. Files go
 * first (storage doesn't cascade), then the auth user, which cascades to the
 * profile and everything that references it.
 */
export async function deleteAccount(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  if (String(fd.get('email') ?? '').trim().toLowerCase() !== (me.email ?? '').toLowerCase()) return { message: 'Type your email address exactly to confirm.' };
  if (!hasServiceRole()) return { message: 'Account deletion isn’t switched on here yet. Write to us and we’ll do it within 30 days.' };
  const admin = supabaseAdmin();
  for (const bucket of ['shots', 'avatars']) {
    for (let i = 0; i < 100; i++) {
      const { data } = await admin.storage.from(bucket).list(me.id, { limit: 100 });
      if (!data?.length) break;
      await admin.storage.from(bucket).remove(data.map((f) => `${me.id}/${f.name}`));
    }
  }
  const { error } = await admin.auth.admin.deleteUser(me.id);
  if (error) return { message: `Couldn’t delete the account: ${error.message}. Write to us and we’ll finish it.` };
  await db.auth.signOut().catch(() => undefined);
  redirect('/welcome?bye=1');
}
