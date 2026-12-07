import type { Metadata } from 'next';
import Link from 'next/link';
import { myCollections, recentExports, sharedCollections, stillUrl } from '@/shots/data';
import { cinderraBoardHref } from '@/shots/cinderra';
import { VISIBILITY, label } from '@/shots/vocab';
import { NewCollection } from '@/shots/ui/collection-tools';
import type { Collection } from '@/shots/types';

export const metadata: Metadata = { title: 'Collections' };

export default async function Collections() {
  const [mine, shared, sent] = await Promise.all([myCollections(), sharedCollections(), recentExports()]);
  return (
    <main className="page">
      <header className="pagehead">
        <div>
          <h1>Collections</h1>
          <p className="dim">Select stills anywhere in the library, then add them to a collection or send them to Cinderra as a board.</p>
        </div>
        <NewCollection />
      </header>
      {mine.length ? <div className="cols">{mine.map((c) => <Card key={c.id} c={c} />)}</div> : (
        <div className="empty"><b>No collections yet.</b><span>Name one above to start.</span></div>
      )}

      {shared.length ? (
        <section className="sect">
          <h2>Shared with you <span>{shared.length}</span></h2>
          <div className="cols">{shared.map((c) => <Card key={c.id} c={c} />)}</div>
        </section>
      ) : null}

      {sent.length ? (
        <section className="sect">
          <h2>Sent to Cinderra <span>{sent.length}</span></h2>
          <div className="list">
            {sent.map((s) => (
              <a key={s.id} className="list-row" href={cinderraBoardHref(s.board_id)} target="_blank" rel="noreferrer">
                <span className="grow"><b>{s.title}</b><span>{s.shots} stills · {new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></span>
                <span className="dim">Open ↗</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Card({ c }: { c: Collection }) {
  return (
    <Link href={`/collections/${c.id}`} className="col">
      <div className="col-cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {[0, 1, 2].map((i) => (c.cover[i] ? <img key={i} src={stillUrl(c.cover[i]!)} alt="" loading="lazy" /> : <span key={i} />))}
      </div>
      <div className="col-meta">
        <b>{c.name}</b>
        <span>{c.count} stills · {label(VISIBILITY, c.visibility)}</span>
      </div>
    </Link>
  );
}
