import type { Metadata } from 'next';
import Link from 'next/link';
import { listFilms, stillUrl } from '@/shots/data';

export const metadata: Metadata = { title: 'Add stills' };

export default async function Add(props: PageProps<'/sd/add'>) {
  const sp = await props.searchParams;
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().toLowerCase();
  const films = (await listFilms()).filter((f) => !q || [f.title, f.director, f.cinematographer].join(' ').toLowerCase().includes(q));
  return (
    <main className="page narrow">
      <header className="pagehead">
        <div>
          <h1>Add stills</h1>
          <p className="dim">Stills belong to a film. Choose the film, or create it first.</p>
        </div>
      </header>
      <div className="add-split">
        <Link href="/films/new" className="add-new">
          <span className="plus">+</span>
          <span><b>New film</b><span className="small">Title, credits, camera package, visibility</span></span>
        </Link>
        <div className="stack">
          <form action="/add" className="findfilm"><input name="q" defaultValue={q} placeholder="Find an existing film" aria-label="Find a film" /><button className="btn">Find</button></form>
          <div className="list">
            {films.map((f) => (
              <Link key={f.id} href={`/films/${f.id}/add`} className="list-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f.cover ? <img src={stillUrl(f.cover)} alt="" /> : <span className="thumb-empty" />}
                <span className="grow"><b>{f.title}</b><span>{[f.year, f.cinematographer && `DP ${f.cinematographer}`].filter(Boolean).join(' · ')}</span></span>
                <span className="dim small">{f.shots} stills</span>
              </Link>
            ))}
            {!films.length ? <p className="dim">No film matches. Create it on the left.</p> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
