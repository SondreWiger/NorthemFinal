import type { Metadata } from 'next';
import Link from 'next/link';
import { env } from '@northem/core/env';
import { session } from '@/shots/data';
import { CONTACT } from '@/shots/ui/site';
import { DeleteDataForm, NameForm, PasswordForm } from '@/shots/ui/account-forms';

export const metadata: Metadata = { title: 'Account' };

export default async function Account(props: PageProps<'/sd/account'>) {
  const sp = await props.searchParams;
  const { me, demo } = await session();
  return (
    <main className="page narrow">
      <header className="pagehead">
        <div>
          <h1>Account</h1>
          <p className="dim">{demo ? 'Demo library' : <>Signed in as {me.email} with your Northem account.</>}</p>
        </div>
        {demo ? null : <form action="/auth/signout" method="post"><button className="btn">Sign out</button></form>}
      </header>
      {sp.deleted ? <div className="notice notice-ok" style={{ marginBottom: 16 }}>Your Stillroom content is deleted. Your Northem account is still there.</div> : null}

      <fieldset className="fs">
        <legend>Profile<small>Shown to people you share films and collections with.</small></legend>
        <NameForm name={me.name} />
      </fieldset>

      <fieldset className="fs">
        <legend>Password<small>Changes it for every Northem tool.</small></legend>
        <PasswordForm reset={Boolean(sp.reset)} />
      </fieldset>

      <fieldset className="fs">
        <legend>Northem account<small>The same account works in the portal and the other tools.</small></legend>
        <p className="muted">Your photo, profile page and company memberships are managed on the <a href={`${env.portalUrl}/me`}>Northem portal</a>. To delete the Northem account itself, write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </fieldset>

      <fieldset className="fs">
        <legend>Delete your Stillroom content<small>Films and stills you added, your collections and Cinderra history. Can’t be undone.</small></legend>
        <p className="muted">Deleting a film also removes the stills other people added to it. Boards already in Cinderra stay there.</p>
        <DeleteDataForm />
      </fieldset>

      <p className="dim small" style={{ marginTop: 28 }}><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/cookies">Cookies</Link></p>
    </main>
  );
}
