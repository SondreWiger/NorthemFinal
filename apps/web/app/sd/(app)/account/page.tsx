import type { Metadata } from 'next';
import Link from 'next/link';
import { env } from '@northem/core/env';
import { SUITE_APPS } from '@northem/core/suite';
import { session } from '@/shots/data';
import { CONTACT } from '@/shots/ui/site';
import { AvatarForm, DeleteAccountForm, DeleteDataForm, EmailForm, MailPrefsForm, NameForm, PasswordForm, SessionsForm } from '@/shots/ui/account-forms';

export const metadata: Metadata = { title: 'Account' };

const SECTIONS = [['profile', 'Profile'], ['sign-in', 'Sign-in and security'], ['email', 'Emails'], ['apps', 'Northem apps'], ['data', 'Your data']] as const;

export default async function Account(props: PageProps<'/sd/account'>) {
  const sp = await props.searchParams;
  const { db, me, demo } = await session();
  const initials = me.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  // A few numbers and settings that live outside the session object.
  let headline: string | null = null;
  let reviewMail = true;
  let lastSignIn: string | null = null;
  const counts = { stills: 0, approved: 0, pending: 0, films: 0, notes: 0, collections: 0 };
  if (db) {
    const head = (t: string, col: string, extra?: [string, string]) => {
      let q = db.from(t).select('id', { count: 'exact', head: true }).eq(col, me.id);
      if (extra) q = q.eq(extra[0], extra[1]);
      return q.then((r) => r.count ?? 0);
    };
    const [{ data: p }, { data: u }, stills, approved, pending, films, notes, collections] = await Promise.all([
      db.from('profiles').select('headline').eq('id', me.id).maybeSingle(),
      db.auth.getUser(),
      head('sd_shots', 'created_by'), head('sd_shots', 'created_by', ['review_status', 'approved']), head('sd_shots', 'created_by', ['review_status', 'pending']),
      head('sd_films', 'created_by'), head('sd_notes', 'author_id'), head('sd_collections', 'owner_id'),
    ]);
    headline = (p?.headline as string | null) ?? null;
    reviewMail = u.user?.user_metadata?.sd_review_mail !== false;
    lastSignIn = u.user?.last_sign_in_at ?? null;
    Object.assign(counts, { stills, approved, pending, films, notes, collections });
  }
  const portal = env.portalUrl.replace(/\/$/, '');
  const apps = Object.values(SUITE_APPS).filter((a) => a.sso);

  return (
    <main className="page account">
      <header className="pagehead">
        <div>
          <h1>Account</h1>
          <p className="dim">{demo ? 'Demo library' : <>Signed in as {me.email} with your Northem account.</>}</p>
        </div>
        {demo ? null : <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>}
      </header>
      {sp.deleted ? <div className="notice notice-ok" style={{ marginBottom: 16 }}>Your Stillroom content is deleted. Your Northem account is still there.</div> : null}

      <div className="account-grid">
        <nav className="account-nav" aria-label="Account sections">
          {SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
        </nav>
        <div className="stack" style={{ gap: 0 }}>
          <div className="statrow">
            <Link href="/submissions"><b>{counts.stills}</b><span>stills sent</span></Link>
            <Link href="/submissions"><b>{counts.approved}</b><span>approved</span></Link>
            <Link href="/submissions"><b>{counts.pending}</b><span>waiting</span></Link>
            <Link href="/films"><b>{counts.films}</b><span>films added</span></Link>
            <div><b>{counts.notes}</b><span>notes</span></div>
            <Link href="/collections"><b>{counts.collections}</b><span>collections</span></Link>
          </div>

          <fieldset className="fs" id="profile">
            <legend>Profile<small>Shown next to your shared notes, to reviewers, and to people you share with.</small></legend>
            <AvatarForm userId={me.id} avatar={me.avatar} initials={initials} demo={demo} />
            <NameForm name={me.name} headline={headline} />
          </fieldset>

          <fieldset className="fs" id="sign-in">
            <legend>Sign-in and security<small>These change your Northem account, so they apply to every Northem tool.</small></legend>
            <EmailForm email={me.email} confirmed={Boolean(sp.email)} />
            <PasswordForm reset={Boolean(sp.reset)} />
            <div className="stack">
              <span className="label">Devices</span>
              <p className="muted small">{lastSignIn ? <>Last sign-in {new Date(lastSignIn).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. </> : null}Lost a phone, or signed in on a shared computer?</p>
              <SessionsForm />
            </div>
          </fieldset>

          <fieldset className="fs" id="email">
            <legend>Emails<small>Account emails (confirmations, password resets) always come. This is the optional one.</small></legend>
            <MailPrefsForm reviewMail={reviewMail} />
          </fieldset>

          <fieldset className="fs" id="apps">
            <legend>Northem apps<small>One Northem account signs you in to all of them, without another password.</small></legend>
            <div className="apps">
              {apps.map((a) => (
                <a key={a.id} href={`${portal}/suite/open?app=${a.id}`} className="app">
                  <i style={{ color: a.accent }}>{a.glyph}</i>
                  <span><b>{a.name}</b><span className="dim small">{a.blurb}</span></span>
                </a>
              ))}
              <a href={`${portal}/me`} className="app">
                <i>◍</i>
                <span><b>Northem portal</b><span className="dim small">Your profile page, companies and invitations.</span></span>
              </a>
            </div>
          </fieldset>

          <fieldset className="fs" id="data">
            <legend>Your data<small>Take it with you, or take it out.</small></legend>
            <div className="stack">
              <span className="label">Download</span>
              <p className="muted small">Everything you added, as one JSON file: films, stills (with links to the files), packs, notes, collections and Cinderra history.</p>
              <div><a className="btn" href="/api/stillroom/export" download>Download my Stillroom data</a></div>
            </div>
            <div className="stack">
              <span className="label">Delete your Stillroom content</span>
              <p className="muted small">Films and stills you added, your notes, collections and Cinderra history. Deleting a film also removes the stills other people added to it. Boards already in Cinderra stay there. Your Northem account stays.</p>
              <DeleteDataForm />
            </div>
            <div className="stack">
              <span className="label">Delete your Northem account</span>
              <p className="muted small">Deletes the account in every Northem tool, with everything you added to Stillroom and your profile. It can’t be undone. Questions first? Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
              <DeleteAccountForm email={me.email} />
            </div>
          </fieldset>

          <p className="dim small" style={{ marginTop: 28 }}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/guidelines">Guidelines</Link></p>
        </div>
      </div>
    </main>
  );
}
