import type { Metadata } from 'next';
import Link from 'next/link';
import { listFilms, stillUrl } from '@/data';

export const metadata: Metadata = { title: 'Add' };

export default async function Add(props: PageProps<'/add'>) {
  const sp = await props.searchParams;
  const q = (typeof sp.q === 'string' ? sp.q : '').trim().toLowerCase();
  const films = (await listFilms()).filter((f) => !q || [f.title, f.director, f.cinematographer].join(' ').toLowerCase().includes(q));
  return (
    <main className="narrow">
      <div className="page-head">
        <span className="mono dim">04 · Add</span>
        <h1 className="huge">Add shots<i>.</i></h1>
        <p className="muted">Stills go under a film. Pick the film, or make it first: your own work or anyone else’s.</p>
      </div>
      <div className="add-split">
        <Link href="/films/new" className="add-new">
          <b className="huge">+<i>.</i></b>
          <span><b>New film</b><span className="mono dim">Title, credits, kit, who sees it</span></span>
        </Link>
        <div className="stack">
          <form action="/add" className="search small"><input name="q" defaultValue={q} placeholder="Find a film already here" /><button className="btn">Find</button></form>
          <div className="list">
            {films.map((f) => (
              <Link key={f.id} href={`/films/${f.id}/add`} className="list-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f.cover ? <img src={stillUrl(f.cover)} alt="" /> : <span className="thumb-empty" />}
                <span className="grow"><b>{f.title}</b><span className="mono dim">{[f.year, f.cinematographer && `DP ${f.cinematographer}`].filter(Boolean).join(' · ')}</span></span>
                <span className="mono">{f.shots} →</span>
              </Link>
            ))}
            {!films.length ? <p className="muted">No film by that name yet. Make it on the left.</p> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
