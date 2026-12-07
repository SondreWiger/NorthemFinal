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
    <main className="page narrow">
      <header className="pagehead"><div>
        <Link href="/films" className="crumb">← Films</Link>
        <h1>New film</h1>
        <p className="dim">Your own work or a reference film. You add stills on the next step.</p>
      </div></header>
      <ActionForm action={saveFilm} submit="Save and add stills">
        <FilmFields orgs={orgs} />
      </ActionForm>
    </main>
  );
}
