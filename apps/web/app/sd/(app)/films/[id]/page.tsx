import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFilm, stillUrl } from '@/shots/data';
import { FILM_KIND, VISIBILITY, label } from '@/shots/vocab';
import { StillGrid } from '@/shots/ui/still';
import { PickAll } from '@/shots/ui/tray';

export async function generateMetadata(props: PageProps<'/sd/films/[id]'>): Promise<Metadata> {
  const r = await getFilm((await props.params).id);
  return { title: r?.film.title ?? 'Film' };
}

export default async function FilmPage(props: PageProps<'/sd/films/[id]'>) {
  const r = await getFilm((await props.params).id);
  if (!r) notFound();
  const { film: f, shots, canEdit } = r;
  const cover = shots[0];
  const credits = ([
    ['Director', f.director], ['Cinematographer', f.cinematographer], ['Production design', f.production_designer],
    ['Costume', f.costume_designer], ['Gaffer', f.gaffer], ['Colourist', f.colourist], ['Editor', f.editor],
    ['Studio', f.studio], ['Camera', f.camera], ['Lenses', f.lenses], ['Film stock', f.film_stock],
    ['Aspect ratio', f.aspect_ratio ? `${f.aspect_ratio}:1` : null],
  ] as const).filter(([, v]) => v);

  return (
    <main className="page">
      <Link href="/films" className="crumb">← Films</Link>
      <header className="filmhead">
        <div className="film-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover ? <img src={stillUrl(cover.storage_path)} alt="" /> : <span>No stills yet</span>}
        </div>
        <div>
          <h1>{f.title}</h1>
          <div className="meta">{[f.year, label(FILM_KIND, f.kind), f.country, ...(f.genres ?? [])].filter(Boolean).join(' · ')}</div>
          <div className="chips" style={{ marginTop: 8 }}>
            {f.is_own ? <span className="chip">Northem production</span> : null}
            <span className="chip">{label(VISIBILITY, f.visibility)}</span>
            {f.imdb_id ? <a className="chip" href={`https://www.imdb.com/title/${f.imdb_id}/`} target="_blank" rel="noreferrer">IMDb ↗</a> : null}
          </div>
          {f.synopsis ? <p className="syn">{f.synopsis}</p> : null}
          {credits.length ? (
            <dl className="credits">{credits.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          ) : null}
        </div>
        <div className="side-actions">
          <Link href={`/films/${f.id}/add`} className="btn btn-primary">{f.visibility === 'everyone' ? 'Submit stills' : 'Add stills'}</Link>
          <PickAll ids={shots.map((s) => s.id)} label="Select all stills" />
          <Link href={`/?film=${f.id}`} className="btn">Open in library</Link>
          {canEdit ? <Link href={`/films/${f.id}/edit`} className="btn">Edit film</Link> : null}
        </div>
      </header>

      {f.review_status === 'pending' ? <div className="notice" style={{ marginBottom: 16 }}>This film is waiting for review. Until a Northem reviewer approves it, only you can see it. <Link href="/submissions">See your submissions</Link></div> : null}
      {f.review_status === 'rejected' ? <div className="notice notice-bad" style={{ marginBottom: 16 }}>This film wasn’t approved for the public library{f.review_note ? `: ${f.review_note}` : '.'} Fix it and save it again to send it back to review.</div> : null}
      <section>
        <h2 className="sub">Stills <span className="dim">{shots.length}</span></h2>
        {shots.length ? <StillGrid shots={shots} /> : (
          <div className="empty"><b>No stills yet.</b><Link href={`/films/${f.id}/add`}>Upload the first ones</Link></div>
        )}
      </section>
    </main>
  );
}
