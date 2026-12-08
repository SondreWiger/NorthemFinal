import type { Metadata } from 'next';
import Link from 'next/link';
import { publicFilms, publicStats, stillUrl } from '@/shots/data';
import { FILM_KIND, label } from '@/shots/vocab';

export const revalidate = 600;

export const metadata: Metadata = {
  title: 'Explore films',
  description: 'Every film in Stillroom’s public library, with stills and the camera, lens and lighting behind them.',
  alternates: { canonical: '/explore' },
};

export default async function Explore(props: PageProps<'/sd/explore'>) {
  const sp = await props.searchParams;
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().toLowerCase().slice(0, 80);
  const [films, stats] = await Promise.all([publicFilms(), publicStats()]);
  const list = films.filter((f) => !q || [f.title, f.director, f.cinematographer, f.year].join(' ').toLowerCase().includes(q));
  return (
    <main className="pubpage">
      <header className="pubhead">
        <div>
          <h1>Films in the library</h1>
          <p className="dim">{stats.films.toLocaleString('en')} films · {stats.stills.toLocaleString('en')} stills, all reviewed. Sign in to search every still by lens, light and framing.</p>
        </div>
        <form action="/explore" className="pubsearch" role="search">
          <input name="q" defaultValue={q} placeholder="Film, director or cinematographer" aria-label="Search films" />
        </form>
      </header>
      {list.length ? (
        <div className="films pubfilms">
          {list.map((f) => (
            <Link key={f.id} href={`/film/${f.id}`} className="film">
              <div className="film-cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f.cover ? <img src={stillUrl(f.cover)} alt="" loading="lazy" /> : <span>No stills yet</span>}
              </div>
              <div className="film-meta">
                <b>{f.title}{f.year ? <span className="dim"> ({f.year})</span> : null}</b>
                <span className="dim small">{[f.director, f.cinematographer ? `DP ${f.cinematographer}` : null].filter(Boolean).join(' · ') || label(FILM_KIND, f.kind)}</span>
                <span className="dim small">{f.shots} {f.shots === 1 ? 'still' : 'stills'}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty"><p><b>{q ? 'No film matches that.' : 'No films yet.'}</b></p><p className="dim">Know one that belongs here? <Link href="/signup">Make an account</Link> and send a pack of stills.</p></div>
      )}
    </main>
  );
}
