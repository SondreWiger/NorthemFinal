import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publicFilm, stillUrl, thumbUrl } from '@/shots/data';
import { FILM_KIND, FRAME_SIZE, LIGHT_KEY, TIME_OF_DAY, label } from '@/shots/vocab';
import { SD_URL, jsonLd } from '@/shots/seo';

export const revalidate = 600;

const describe = (f: NonNullable<Awaited<ReturnType<typeof publicFilm>>>['film']) =>
  [f.director ? `Directed by ${f.director}` : null, f.cinematographer ? `shot by ${f.cinematographer}` : null, f.camera ? `on ${f.camera}` : null].filter(Boolean).join(', ');

export async function generateMetadata(props: PageProps<'/sd/film/[id]'>): Promise<Metadata> {
  const r = await publicFilm((await props.params).id);
  if (!r) return { title: 'Film not found', robots: { index: false } };
  const f = r.film;
  const title = `${f.title}${f.year ? ` (${f.year})` : ''}: stills and how they were shot`;
  const d = describe(f);
  const description = `${r.total} reviewed stills from ${f.title}${f.year ? ` (${f.year})` : ''}${d ? `. ${d}` : ''}. Camera, lens, light and framing for each frame.`;
  const cover = r.shots[0];
  return {
    title, description,
    alternates: { canonical: `/film/${f.id}` },
    openGraph: { title, description, type: 'video.movie', url: `/film/${f.id}`, images: cover ? [{ url: stillUrl(cover.storage_path), width: cover.width ?? undefined, height: cover.height ?? undefined }] : undefined },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PublicFilmPage(props: PageProps<'/sd/film/[id]'>) {
  const r = await publicFilm((await props.params).id);
  if (!r) notFound();
  const { film: f, shots, total } = r;
  const credits: [string, string | null][] = [
    ['Director', f.director], ['Cinematographer', f.cinematographer], ['Production design', f.production_designer], ['Costume', f.costume_designer],
    ['Editor', f.editor], ['Colourist', f.colourist], ['Gaffer', f.gaffer], ['Studio', f.studio], ['Country', f.country],
    ['Camera', f.camera], ['Lenses', f.lenses], ['Film stock', f.film_stock], ['Aspect ratio', f.aspect_ratio ? `${f.aspect_ratio}:1` : null],
  ];
  const ld = {
    '@context': 'https://schema.org', '@type': f.kind === 'series' ? 'TVSeries' : 'Movie', name: f.title,
    ...(f.year ? { dateCreated: String(f.year) } : {}),
    ...(f.director ? { director: { '@type': 'Person', name: f.director } } : {}),
    ...(f.cinematographer ? { contributor: { '@type': 'Person', name: f.cinematographer, jobTitle: 'Cinematographer' } } : {}),
    ...(f.country ? { countryOfOrigin: f.country } : {}),
    ...(f.imdb_id ? { sameAs: `https://www.imdb.com/title/${f.imdb_id}/` } : {}),
    url: `${SD_URL}/film/${f.id}`,
    image: shots.slice(0, 6).map((s) => stillUrl(s.storage_path)),
  };
  return (
    <main className="pubpage">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <nav className="crumbs small"><Link href="/explore">Films</Link> / <span>{f.title}</span></nav>
      <header className="pubfilmhead">
        <div>
          <span className="label">{label(FILM_KIND, f.kind)}</span>
          <h1>{f.title}{f.year ? <span className="dim"> ({f.year})</span> : null}</h1>
          {describe(f) ? <p className="lead">{describe(f)}.</p> : null}
          {f.synopsis ? <p className="dim prose">{f.synopsis}</p> : null}
        </div>
        <div className="row">
          <Link href={`/films/${f.id}`} className="btn btn-primary">See all {total} stills</Link>
          <span className="dim small">Free with a Northem account</span>
        </div>
      </header>
      <div className="pubfilm">
        <div className="pubgrid">
          {shots.map((s) => {
            const tech = [s.focal_mm ? `${Number(s.focal_mm)}mm` : null, s.aperture, label(FRAME_SIZE, s.frame_size), label(LIGHT_KEY, s.light_key), label(TIME_OF_DAY, s.time_of_day)].filter(Boolean).join(' · ');
            return (
              <figure key={s.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumbUrl(s)} alt={`${f.title}${s.scene ? `: ${s.scene}` : ''}${tech ? ` (${tech})` : ''}`} loading="lazy" style={s.width && s.height ? { aspectRatio: `${s.width} / ${s.height}` } : undefined} />
                <figcaption>{s.scene ? <b>{s.scene}</b> : null}{tech ? <span className="tech dim">{tech}</span> : null}</figcaption>
              </figure>
            );
          })}
        </div>
        <aside className="pubcredits">
          <dl className="kv">
            {credits.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {f.imdb_id ? <a className="small" href={`https://www.imdb.com/title/${f.imdb_id}/`} rel="noreferrer nofollow" target="_blank">IMDb ↗</a> : null}
        </aside>
      </div>
      {total > shots.length ? (
        <section className="cta">
          <h2>{total - shots.length} more stills from {f.title}</h2>
          <p className="dim">Sign in to see them all, search by lens and light, take notes on frames and build collections. It’s free.</p>
          <div className="row"><Link href="/signup" className="btn btn-primary">Create a Northem account</Link><Link href={`/login?next=/films/${f.id}`} className="btn">Sign in</Link></div>
        </section>
      ) : null}
    </main>
  );
}
