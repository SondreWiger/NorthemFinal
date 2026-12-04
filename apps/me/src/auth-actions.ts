'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { hasSupabase, safeNext } from '@northem/core/env';

export interface AuthState { ok?: boolean; message?: string }

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

// The same Northem account as the portal and admin. No sign-up here.
export async function authAction(_prev: AuthState | null, fd: FormData): Promise<AuthState> {
  if (!hasSupabase) return { message: 'Supabase er ikke satt opp for denne deployen ennå.' };
  const magic = fd.get('mode') === 'magic';
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const next = safeNext(fd.get('next'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: 'Skriv inn e-postadressen din.' };
  const supabase = await supabaseServer();
  if (magic) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: false } });
    return error ? { message: error.message } : { ok: true, message: `Sjekk ${email}. Lenken virker én gang.` };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: error.message === 'Invalid login credentials' ? 'Feil e-post eller passord.' : error.message };
  redirect(next);
}
