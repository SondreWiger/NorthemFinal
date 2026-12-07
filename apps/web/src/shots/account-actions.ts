'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { session } from './data';

export interface AccountState { ok?: boolean; message?: string }
const DEMO: AccountState = { message: 'This is the demo library. Connect Supabase to change your account.' };

export async function saveName(_prev: AccountState | null, fd: FormData): Promise<AccountState> {
  const { db, me } = await session();
  if (!db) return DEMO;
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  if (!name) return { message: 'Enter a name.' };
  const { error } = await db.from('profiles').update({ display_name: name }).eq('id', me.id);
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
  for (const [table, col] of [['sd_exports', 'user_id'], ['sd_collections', 'owner_id'], ['sd_shots', 'created_by'], ['sd_films', 'created_by']] as const) {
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
