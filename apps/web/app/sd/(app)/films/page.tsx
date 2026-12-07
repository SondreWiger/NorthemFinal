import type { Metadata } from 'next';
import Link from 'next/link';
import { listFilms, stillUrl } from '@/shots/data';
import { FILM_KIND, label } from '@/shots/vocab';

export const metadata: Metadata = { title: 'Films' };

export default async function Films() {
  const films = await listFilms();
  const total = films.reduce((n, f) => n + f.shots, 0);
  return (
    <main className="page">
      <header className="pagehead">
        <div>
          <h1>Films</h1>
          <p className="dim">{films.length} films · {total.toLocaleString('en')} stills. Yours, Northem productions and reference films.</p>
        </div>
        <Link href="/films/new" className="btn btn-primary">New film</Link>
      </header>
      <div className="films">
        {films.map((f) => (
          <Link key={f.id} href={`/films/${f.id}`} className="film">
            <div className="film-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.cover ? <img src={stillUrl(f.cover)} alt="" loading="lazy" /> : <span>No stills yet</span>}
              {f.is_own ? <span className="tag-own">Northem</span> : null}
            </div>
            <div className="film-meta">
              <div>
                <b>{f.title}</b>
                <span>{[f.year, label(FILM_KIND, f.kind), f.cinematographer ? `DP ${f.cinematographer}` : null].filter(Boolean).join(' · ')}</span>
              </div>
              <span className="n">{f.shots}</span>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
