import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { hasSupabase, safeNext } from '@northem/core/env';
import { LoginForm } from '@/shots/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function Login(props: PageProps<'/sd/login'>) {
  const sp = await props.searchParams;
  const next = safeNext(sp.next);
  if (hasSupabase && (await (await supabaseServer()).auth.getUser()).data.user) redirect(next);
  return (
    <div className="auth-card">
      <h1>Sign in</h1>
      <p className="muted">Use your Northem account. If you’re signed in to the Northem portal, you’re already signed in here.</p>
      {typeof sp.error === 'string' ? <div className="notice notice-bad">That link didn’t work. It may have expired; try again.</div> : null}
      <LoginForm next={next} />
      <p className="dim small">New here? <Link href="/signup">Create a Northem account</Link></p>
    </div>
  );
}
