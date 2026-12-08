import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sharedCollection, stillUrl, thumbUrl } from '@/shots/data';
import { FRAME_SIZE, label } from '@/shots/vocab';

// Shared links are private to whoever has them: never indexed.
export async function generateMetadata(props: PageProps<'/sd/s/[token]'>): Promise<Metadata> {
  const c = await sharedCollection((await props.params).token);
  return { title: c ? c.name : 'Link not found', robots: { index: false, follow: false }, openGraph: c?.shots[0] ? { images: [{ url: stillUrl(c.shots[0].storage_path) }] } : undefined };
}

export default async function SharedCollectionPage(props: PageProps<'/sd/s/[token]'>) {
  const c = await sharedCollection((await props.params).token);
  if (!c) notFound();
  return (
    <main className="pubpage">
      <header className="pubhead">
        <div>
          <span className="label">Shared collection · from {c.owner}</span>
          <h1>{c.name}</h1>
          {c.description ? <p className="dim prose">{c.description}</p> : null}
          <p className="dim small">{c.shots.length} {c.shots.length === 1 ? 'still' : 'stills'}</p>
        </div>
      </header>
      {c.shots.length ? (
        <div className="pubgrid wide">
          {c.shots.map((s) => {
            const tech = [s.focal_mm ? `${Number(s.focal_mm)}mm` : null, s.aperture, label(FRAME_SIZE, s.frame_size), s.camera].filter(Boolean).join(' · ');
            return (
              <figure key={s.id}>
                <a href={stillUrl(s.storage_path)} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbUrl(s)} alt={`${s.film.title}${s.scene ? `: ${s.scene}` : ''}`} loading="lazy" style={s.width && s.height ? { aspectRatio: `${s.width} / ${s.height}` } : undefined} />
                </a>
                <figcaption>
                  <b>{s.film.title}{s.film.year ? ` (${s.film.year})` : ''}</b>
                  {s.scene ? <span>{s.scene}</span> : null}
                  {tech ? <span className="tech dim">{tech}</span> : null}
                  {s.note ? <span className="dim">“{s.note}”</span> : null}
                </figcaption>
              </figure>
            );
          })}
        </div>
      ) : <div className="empty"><p className="dim">Nothing in this collection can be shown with a link.</p></div>}
      <section className="cta">
        <h2>Make your own</h2>
        <p className="dim">Stillroom is a free reference library of film stills, with the camera, lens and light behind each one.</p>
        <div className="row"><Link href="/signup" className="btn btn-primary">Get started</Link><Link href="/welcome" className="btn">What is Stillroom?</Link></div>
      </section>
    </main>
  );
}
