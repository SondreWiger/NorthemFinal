import type { Metadata } from 'next';
import Link from 'next/link';
import { myOrgs } from '@/data';
import { saveFilm } from '@/actions';
import { FilmFields } from '@/ui/fields';
import { ActionForm } from '@/ui/forms';

export const metadata: Metadata = { title: 'New film' };

export default async function NewFilm() {
  const orgs = await myOrgs();
  return (
    <main className="narrow">
      <div className="page-head">
        <Link href="/films" className="mono dim">← Films</Link>
        <h1 className="huge">New film<i>.</i></h1>
        <p className="muted">Your own work or someone else’s. Next you’ll drop the stills in.</p>
      </div>
      <ActionForm action={saveFilm} submit="Save and add stills →">
        <FilmFields orgs={orgs} />
      </ActionForm>
    </main>
  );
}
