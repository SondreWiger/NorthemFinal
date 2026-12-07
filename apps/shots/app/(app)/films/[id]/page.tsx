import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFilm, stillUrl } from '@/data';
import { FILM_KIND, VISIBILITY, label } from '@/vocab';
import { StillGrid } from '@/ui/still';
import { PickAll } from '@/ui/tray';

export async function generateMetadata(props: PageProps<'/films/[id]'>): Promise<Metadata> {
  const r = await getFilm((await props.params).id);
  return { title: r?.film.title ?? 'Film' };
}

export default async function FilmPage(props: PageProps<'/films/[id]'>) {
  const r = await getFilm((await props.params).id);
  if (!r) notFound();
  const { film: f, shots, canEdit } = r;
  const cover = shots[0];
  const credits = ([
    ['Director', f.director], ['Cinematographer', f.cinematographer], ['Production design', f.production_designer],
    ['Costume', f.costume_designer], ['Gaffer', f.gaffer], ['Colourist', f.colourist], ['Editor', f.editor],
    ['Studio', f.studio], ['Camera', f.camera], ['Lenses', f.lenses], ['Film stock', f.film_stock],
  ] as const).filter(([, v]) => v);

  return (
    <main>
      <section className="film-hero">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={stillUrl(cover.storage_path)} alt="" />
        ) : null}
        <div className="film-hero-in">
          <span className="mono">{[label(FILM_KIND, f.kind), f.year, f.country, ...(f.genres ?? [])].filter(Boolean).join(' · ')}</span>
          <h1 className="huge">{f.title}<i>.</i></h1>
          <div className="row">
            {f.is_own ? <span className="pill accent">Northem production</span> : null}
            <span className="pill">{label(VISIBILITY, f.visibility)}</span>
          </div>
        </div>
      </section>

      <section className="numbers">
        <div className="num"><b>{String(shots.length).padStart(2, '0')}</b><span className="mono">stills</span></div>
        <div className="num"><b>{f.aspect_ratio || '—'}</b><span className="mono">aspect : 1</span></div>
        <div className="num"><b>{f.year ?? '—'}</b><span className="mono">year</span></div>
        <div className="num"><b>{new Set(shots.map((s) => s.lens).filter(Boolean)).size || '—'}</b><span className="mono">lenses logged</span></div>
      </section>

      <section className="film-body">
        <div>
          {f.synopsis ? <p className="lede">{f.synopsis}</p> : null}
          <dl className="credits">
            {credits.map(([k, v], i) => (
              <div key={k}><dt className="mono"><span>{String(i + 1).padStart(2, '0')}</span>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          {f.imdb_id ? <a className="mono dim" href={`https://www.imdb.com/title/${f.imdb_id}/`} target="_blank" rel="noreferrer">IMDb ↗</a> : null}
        </div>
        <div className="stack film-actions">
          <Link href={`/films/${f.id}/add`} className="btn btn-accent">+ Add stills</Link>
          <PickAll ids={shots.map((s) => s.id)} label="Pick every still" />
          <Link href={`/?film=${f.id}`} className="btn">Filter in the library</Link>
          {canEdit ? <Link href={`/films/${f.id}/edit`} className="btn">Edit film</Link> : null}
        </div>
      </section>

      <section className="sect">
        <h2>Stills <span className="mono">{shots.length}</span></h2>
        {shots.length ? <StillGrid shots={shots} /> : (
          <div className="empty"><b className="huge">Empty<i>.</i></b><p className="muted"><Link href={`/films/${f.id}/add`}>Drop the first stills in →</Link></p></div>
        )}
      </section>
    </main>
  );
}
