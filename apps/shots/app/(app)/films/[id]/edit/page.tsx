import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFilm, myOrgs } from '@/data';
import { deleteFilm, saveFilm } from '@/actions';
import { FilmFields } from '@/ui/fields';
import { ActionForm, Confirm } from '@/ui/forms';

export const metadata: Metadata = { title: 'Edit film' };

export default async function EditFilm(props: PageProps<'/films/[id]/edit'>) {
  const [r, orgs] = await Promise.all([getFilm((await props.params).id), myOrgs()]);
  if (!r || !r.canEdit) notFound();
  return (
    <main className="narrow">
      <div className="page-head">
        <Link href={`/films/${r.film.id}`} className="mono dim">← {r.film.title}</Link>
        <h1 className="huge">Edit film<i>.</i></h1>
      </div>
      <ActionForm action={saveFilm} id={r.film.id} submit="Save film">
        <FilmFields film={r.film} orgs={orgs} />
      </ActionForm>
      <div className="danger"><Confirm action={deleteFilm} id={r.film.id} label={`Delete the film and its ${r.shots.length} stills`} question="Delete the film and every still in it, for everyone?" /></div>
    </main>
  );
}
