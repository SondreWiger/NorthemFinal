import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { env, hasSupabase, safeNext } from '@northem/core/env';
import { LoginForm } from '@/login-form';

export const metadata: Metadata = { title: 'Logg inn' };

export default async function Login(props: PageProps<'/login'>) {
  const sp = await props.searchParams;
  const next = safeNext(sp.next);
  if (hasSupabase && (await (await supabaseServer()).auth.getUser()).data.user) redirect(next);
  return (
    <main className="auth">
      <div className="auth-card">
        <span className="mono dim">Northem · privat</span>
        <div className="huge">Meg<i>.</i></div>
        <p className="muted">Samme Northem-konto som portalen og admin. Er du allerede logget inn der, er du logget inn her også.</p>
        {typeof sp.error === 'string' ? <div className="notice notice-bad">Lenken virket ikke. Den kan ha gått ut, prøv igjen.</div> : null}
        <LoginForm next={next} />
        <a className="mono dim" href={env.portalUrl}>← Til portalen</a>
      </div>
    </main>
  );
}
