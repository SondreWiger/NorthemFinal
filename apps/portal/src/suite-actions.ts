'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServer } from '@northem/core/supabase/server';
import { ORG_COOKIE, requireRole } from '@northem/core/session';
import { cookieDomainFor, serverEnv } from '@northem/core/env';
import { isSuiteApp } from '@northem/core/suite';
import { cookies } from 'next/headers';

export interface StartState { message?: string }

/** Turn a company name into an address: "Fjord Films AS" -> "fjord-films-as". */
function slugify(s: string) {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/æ/gi, 'ae').replace(/ø/gi, 'o').replace(/å/gi, 'a')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 41);
}

async function pickOrg(slug: string) {
  const host = (await headers()).get('host') ?? '';
  (await cookies()).set(ORG_COOKIE, slug, {
    path: '/', sameSite: 'lax', httpOnly: true, secure: !host.startsWith('localhost'), maxAge: 60 * 60 * 24 * 365,
    domain: cookieDomainFor(host, serverEnv().cookieDomain),
  });
}

/** Set up a company: the signed-in person becomes its owner and lands in its suite. */
export async function createCompany(_prev: StartState | null, fd: FormData): Promise<StartState> {
  const name = String(fd.get('name') ?? '').trim();
  const slug = slugify(String(fd.get('slug') ?? '') || name);
  if (name.length < 2) return { message: 'Give the company a name.' };
  if (slug.length < 2) return { message: 'Pick an address with at least two letters or digits.' };
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { message: 'Sign in first.' };
  const { error } = await supabase.rpc('create_company', { p_name: name, p_slug: slug });
  if (error) return { message: error.message.replace(/^.*?: /, '').replace(/^./, (c) => c.toUpperCase()) };
  await pickOrg(slug);
  redirect('/apps?welcome=1');
}

/** Admins switch an app on or off for their whole company. */
export async function setAppEnabled(fd: FormData) {
  const s = await requireRole('admin', '/apps');
  const app = String(fd.get('app') ?? '');
  if (!isSuiteApp(app)) return;
  const enabled = fd.get('enabled') === 'true';
  const supabase = await supabaseServer();
  await supabase.from('org_apps').upsert({ org_id: s.org.id, app, enabled }, { onConflict: 'org_id,app' });
  revalidatePath('/apps');
}
