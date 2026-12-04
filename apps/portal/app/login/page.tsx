import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NorthemMark } from '@northem/ui/micro';
import { getSession, currentOrg } from '@northem/core/session';
import { hasSupabase, safeNext } from '@northem/core/env';
import { LoginForm } from '@/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function Login(props: PageProps<'/login'>) {
  const sp = await props.searchParams;
  const next = safeNext(sp.next);
  if (hasSupabase && (await getSession())) redirect(next);
  const org = hasSupabase ? await currentOrg() : null;
  const brand = org?.branding?.product_name ?? 'Northem Portal';
  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-brand"><NorthemMark />{brand}</div>
        <h1>Welcome back</h1>
        <p className="muted" style={{ margin: 0 }}>Projects, gear, documents and every Northem app, with one account.</p>
        {!hasSupabase ? <div className="notice notice-bad">Supabase isn&apos;t configured for this deployment yet. See SETUP.md.</div> : null}
        {typeof sp.error === 'string' ? <div className="notice notice-bad">That link didn&apos;t work. It may have expired, so try again.</div> : null}
        <LoginForm next={next} />
        <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>Running a company or a production? <a href="/start">Set it up on the Northem Suite</a>.</p>
      </div>
    </main>
  );
}
