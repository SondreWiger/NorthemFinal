import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@northem/core/supabase/server';
import { env, hasSupabase, safeNext } from '@northem/core/env';
import { LoginForm } from '@/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function Login(props: PageProps<'/login'>) {
  const sp = await props.searchParams;
  const next = safeNext(sp.next);
  if (!hasSupabase) redirect('/');
  if ((await (await supabaseServer()).auth.getUser()).data.user) redirect(next);
  return (
    <main className="auth">
      <div className="auth-card">
        <span className="mono dim">Northem · Stillroom</span>
        <div className="huge">Still<br />room<i>.</i></div>
        <p className="muted">The shot library. Same Northem account as the portal: if you’re signed in there, you’re signed in here.</p>
        {typeof sp.error === 'string' ? <div className="notice notice-bad">That link didn’t work. It may have expired, try again.</div> : null}
        <LoginForm next={next} />
        <a className="mono dim" href={`${env.portalUrl}/login`}>No account? Make one on the portal →</a>
      </div>
    </main>
  );
}
