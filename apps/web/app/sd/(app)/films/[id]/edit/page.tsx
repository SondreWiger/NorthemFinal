import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFilm, myOrgs } from '@/shots/data';
import { deleteFilm, saveFilm } from '@/shots/actions';
import { FilmFields } from '@/shots/ui/fields';
import { ActionForm, Confirm } from '@/shots/ui/forms';

export const metadata: Metadata = { title: 'Edit film' };

export default async function EditFilm(props: PageProps<'/sd/films/[id]/edit'>) {
  const [r, orgs] = await Promise.all([getFilm((await props.params).id), myOrgs()]);
  if (!r || !r.canEdit) notFound();
  return (
    <main className="page narrow">
      <header className="pagehead"><div>
        <Link href={`/films/${r.film.id}`} className="crumb">← {r.film.title}</Link>
        <h1>Edit film</h1>
      </div></header>
      <ActionForm action={saveFilm} id={r.film.id} submit="Save film">
        <FilmFields film={r.film} orgs={orgs} />
      </ActionForm>
      <div className="danger"><Confirm action={deleteFilm} id={r.film.id} label={`Delete the film and its ${r.shots.length} stills`} question="Delete the film and every still in it, for everyone?" /></div>
    </main>
  );
}
