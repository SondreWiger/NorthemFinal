import type { Metadata } from 'next';
import Link from 'next/link';
import { myPacks } from '@/shots/data';
import { withdrawPack } from '@/shots/actions';
import { PackCard } from '@/shots/ui/pack';

export const metadata: Metadata = { title: 'Submissions' };

export default async function Submissions() {
  const packs = await myPacks();
  const waiting = packs.filter((p) => p.status === 'pending').length;
  return (
    <main className="page narrow">
      <header className="pagehead">
        <div>
          <h1>Submissions</h1>
          <p className="dim">Packs of stills you sent to the public library. A Northem reviewer checks each one before others can see it{waiting ? `; ${waiting} waiting now` : ''}.</p>
        </div>
        <Link href="/add" className="btn btn-primary">Submit stills</Link>
      </header>
      {packs.length ? (
        <div className="packs">
          {packs.map((p) => (
            <PackCard key={p.id} p={p}>
              {p.status === 'pending' ? (
                <form action={withdrawPack} className="row"><input type="hidden" name="id" value={p.id} /><button className="btn btn-ghost btn-sm">Withdraw</button></form>
              ) : p.status === 'rejected' ? (
                <div className="row"><Link href={`/films/${p.film.id}/add`} className="btn btn-sm">Send a new pack</Link></div>
              ) : null}
            </PackCard>
          ))}
        </div>
      ) : (
        <div className="empty"><b>Nothing sent yet.</b><span>Pick a film, or add one, and upload its stills. <Link href="/add">Submit stills</Link></span></div>
      )}
      <section className="sect">
        <h2>What gets approved</h2>
        <ul className="rules">
          <li>Clean frames: no player controls, logos, watermarks or subtitles burnt in.</li>
          <li>The right film, with the year and the director filled in.</li>
          <li>A note on where the stills come from.</li>
          <li>Details you know to be true. Leave a field empty rather than guess.</li>
        </ul>
      </section>
    </main>
  );
}
