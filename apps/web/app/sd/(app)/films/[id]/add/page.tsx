import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { facets, getFilm, session } from '@/shots/data';
import { ShotFields } from '@/shots/ui/fields';
import { Uploader } from '@/shots/ui/uploader';

export const metadata: Metadata = { title: 'Add stills' };

export default async function AddStills(props: PageProps<'/sd/films/[id]/add'>) {
  const [r, f, { me, demo }] = await Promise.all([getFilm((await props.params).id), facets(), session()]);
  if (!r) notFound();
  const { film } = r;
  return (
    <main className="page narrow addpage">
      <header className="pagehead"><div>
        <Link href={`/films/${film.id}`} className="crumb">← {film.title}</Link>
        <h1>Add stills</h1>
        <p className="dim">To {film.title}{film.year ? ` (${film.year})` : ''}. Drop stills, or grab frames from a video file or YouTube link. Images are resized to 2400 px and read in your browser before upload.</p>
      </div></header>
      <Uploader filmId={film.id} userId={me.id} demo={demo} reviewed={film.visibility === 'everyone' && !me.moderator}>
        <ShotFields batch facets={f} v={{ camera: film.camera, film_stock: film.film_stock, aspect_ratio: film.aspect_ratio }} />
      </Uploader>
    </main>
  );
}
