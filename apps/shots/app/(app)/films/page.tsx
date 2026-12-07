import type { Metadata } from 'next';
import Link from 'next/link';
import { listFilms, stillUrl } from '@/data';
import { FILM_KIND, label } from '@/vocab';

export const metadata: Metadata = { title: 'Films' };

export default async function Films() {
  const films = await listFilms();
  const total = films.reduce((n, f) => n + f.shots, 0);
  return (
    <main>
      <section className="lib-hero">
        <div>
          <span className="mono dim">02 · Films</span>
          <h1 className="huge">Films<i>.</i></h1>
        </div>
        <div className="bignum"><b>{String(films.length).padStart(3, '0')}</b><span className="mono">films · {total} shots</span></div>
      </section>
      <div className="row between" style={{ margin: '6px 0 18px' }}>
        <p className="muted">Yours, Northem’s and anyone else’s. Add a film, then drop its stills in.</p>
        <Link href="/films/new" className="btn btn-accent">+ New film</Link>
      </div>
      <div className="films">
        {films.map((f, i) => (
          <Link key={f.id} href={`/films/${f.id}`} className="film">
            <div className="film-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.cover ? <img src={stillUrl(f.cover)} alt="" loading="lazy" /> : <span className="mono dim">No stills yet</span>}
              <span className="film-n mono">{String(i + 1).padStart(2, '0')}</span>
              {f.is_own ? <span className="pill accent own">Northem</span> : null}
            </div>
            <div className="film-meta">
              <b>{f.title}</b>
              <span className="mono dim">{[f.year, label(FILM_KIND, f.kind), f.cinematographer ? `DP ${f.cinematographer}` : null].filter(Boolean).join(' · ')}</span>
              <span className="film-count">{f.shots}<span className="mono"> shots</span></span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
