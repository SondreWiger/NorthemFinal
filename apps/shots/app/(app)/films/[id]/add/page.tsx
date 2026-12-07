import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { facets, getFilm, session } from '@/data';
import { ShotFields } from '@/ui/fields';
import { Uploader } from '@/ui/uploader';

export const metadata: Metadata = { title: 'Add stills' };

export default async function AddStills(props: PageProps<'/films/[id]/add'>) {
  const [r, f, { me, demo }] = await Promise.all([getFilm((await props.params).id), facets(), session()]);
  if (!r) notFound();
  const { film } = r;
  return (
    <main className="narrow">
      <div className="page-head">
        <Link href={`/films/${film.id}`} className="mono dim">← {film.title}</Link>
        <h1 className="huge">Add stills<i>.</i></h1>
        <p className="muted">To <b>{film.title}</b>{film.year ? ` (${film.year})` : ''}. Pictures are shrunk to 2400 px and their palette is read in your browser before upload.</p>
      </div>
      <Uploader filmId={film.id} userId={me.id} demo={demo}>
        <ShotFields batch facets={f} v={{ camera: film.camera, film_stock: film.film_stock, aspect_ratio: film.aspect_ratio }} />
      </Uploader>
    </main>
  );
}
