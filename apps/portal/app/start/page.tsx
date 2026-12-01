import type { Metadata } from 'next';
import { NorthemMark } from '@northem/ui/micro';
import { getSession, myOrgs } from '@northem/core/session';
import { hasSupabase } from '@northem/core/env';
import { SUITE_APPS, SUITE_ORDER } from '@northem/core/suite';
import { LoginForm } from '@/login-form';
import { StartForm } from './start-form';

export const metadata: Metadata = { title: 'Set up your company' };

export default async function Start() {
  const s = hasSupabase ? await getSession() : null;
  const orgs = s ? await myOrgs() : [];
  return (
    <main className="auth">
      <div className="auth-card" style={{ maxWidth: 520 }}>
        <div className="auth-brand"><NorthemMark />Northem Suite</div>
        <h1>Your whole production, one account</h1>
        <p className="muted" style={{ margin: 0 }}>
          Set up your company once and everyone you add gets {SUITE_ORDER.filter((a) => SUITE_APPS[a].sso).map((a) => SUITE_APPS[a].name).join(', ').replace(/, ([^,]*)$/, ' and $1')}, already connected to each other.
        </p>
        <ul className="list" style={{ margin: 0 }}>
          {SUITE_ORDER.filter((a) => SUITE_APPS[a].sso).map((a) => (
            <li key={a} className="row" style={{ gap: 10, alignItems: 'baseline' }}>
              <span aria-hidden style={{ color: SUITE_APPS[a].accent, width: 16 }}>{SUITE_APPS[a].glyph}</span>
              <span><strong>{SUITE_APPS[a].name}</strong> <span className="muted small">{SUITE_APPS[a].blurb}</span></span>
            </li>
          ))}
        </ul>
        {!hasSupabase ? <div className="notice notice-bad">Supabase isn&apos;t configured for this deployment yet. See SETUP.md.</div> : null}
        {s ? (
          <>
            <StartForm />
            {orgs.length ? <p className="muted small" style={{ margin: 0 }}>Already in {orgs.map((o) => o.name).join(', ')}. <a href="/">Go to the portal</a>.</p> : null}
          </>
        ) : (
          <>
            <p style={{ margin: 0 }}><strong>First, your account.</strong> <span className="muted">Use your work address. Signed in already? <a href="/login?next=/start">Sign in</a>.</span></p>
            <LoginForm next="/start" startInSignup />
          </>
        )}
      </div>
    </main>
  );
}
