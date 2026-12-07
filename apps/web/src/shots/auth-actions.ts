'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { hasSupabase, safeNext } from '@northem/core/env';

export interface AuthState { ok?: boolean; message?: string }

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.endsWith('.localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NO_DB: AuthState = { message: 'Accounts are not switched on for this deployment yet.' };

// Stillroom accounts are Northem accounts: one sign-in for Stillroom, the
// portal and the rest of the suite. Anyone can make one here.
export async function signIn(_prev: AuthState | null, fd: FormData): Promise<AuthState> {
  if (!hasSupabase) return NO_DB;
  const magic = fd.get('mode') === 'magic';
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  const next = safeNext(fd.get('next'));
  if (!EMAIL.test(email)) return { message: 'Enter your email address.' };
  const supabase = await supabaseServer();
  if (magic) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: false } });
    return error ? { message: error.message } : { ok: true, message: `If ${email} has an account, a sign-in link is on its way. It works once.` };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message };
  redirect(next);
}

export async function signUp(_prev: AuthState | null, fd: FormData): Promise<AuthState> {
  if (!hasSupabase) return NO_DB;
  const name = String(fd.get('name') ?? '').trim().slice(0, 80);
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const password = String(fd.get('password') ?? '');
  if (!name) return { message: 'Enter your name.' };
  if (!EMAIL.test(email)) return { message: 'Enter your email address.' };
  if (password.length < 8) return { message: 'Use at least 8 characters for the password.' };
  if (fd.get('terms') !== 'on') return { message: 'Accept the terms and the privacy policy to make an account.' };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: name, signed_up_via: 'stillroom', terms_accepted_at: new Date().toISOString() }, emailRedirectTo: `${await origin()}/auth/callback?next=/` },
  });
  if (error) return { message: error.message };
  if (!data.session) return { ok: true, message: `Almost there. Open the link we sent to ${email} to confirm the address.` };
  redirect('/');
}

export async function forgotPassword(_prev: AuthState | null, fd: FormData): Promise<AuthState> {
  if (!hasSupabase) return NO_DB;
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  if (!EMAIL.test(email)) return { message: 'Enter your email address.' };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent('/account?reset=1')}` });
  return error ? { message: error.message } : { ok: true, message: `If ${email} has an account, a reset link is on its way.` };
}
