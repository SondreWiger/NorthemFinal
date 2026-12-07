import type { Metadata } from 'next';
import Link from 'next/link';
import { myCollections, recentExports, sharedCollections, stillUrl } from '@/data';
import { cinderraBoardHref } from '@/cinderra';
import { VISIBILITY, label } from '@/vocab';
import { NewCollection } from '@/ui/collection-tools';
import type { Collection } from '@/types';

export const metadata: Metadata = { title: 'Collections' };

export default async function Collections() {
  const [mine, shared, sent] = await Promise.all([myCollections(), sharedCollections(), recentExports()]);
  return (
    <main>
      <section className="lib-hero">
        <div>
          <span className="mono dim">03 · Collections</span>
          <h1 className="huge">Collections<i>.</i></h1>
        </div>
        <div className="bignum"><b>{String(mine.length).padStart(2, '0')}</b><span className="mono">yours</span></div>
      </section>
      <NewCollection />
      <p className="muted hint">Pick shots anywhere with the square in the corner. They wait in the tray at the bottom until you put them in a collection or send them to Cinderra.</p>
      <div className="cols">{mine.map((c, i) => <Card key={c.id} c={c} n={i + 1} />)}</div>

      {shared.length ? (
        <section className="sect">
          <h2>Shared with you <span className="mono">{shared.length}</span></h2>
          <div className="cols">{shared.map((c, i) => <Card key={c.id} c={c} n={i + 1} />)}</div>
        </section>
      ) : null}

      {sent.length ? (
        <section className="sect">
          <h2>Sent to Cinderra <span className="mono">{sent.length}</span></h2>
          <div className="list">
            {sent.map((s) => (
              <a key={s.id} className="list-row" href={cinderraBoardHref(s.board_id)} target="_blank" rel="noreferrer">
                <span className="grow"><b>{s.title}</b><span className="mono dim">{s.shots} shots · {new Date(s.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></span>
                <span className="mono">Open ↗</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Card({ c, n }: { c: Collection; n: number }) {
  return (
    <Link href={`/collections/${c.id}`} className="col">
      <div className="col-cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {[0, 1, 2].map((i) => (c.cover[i] ? <img key={i} src={stillUrl(c.cover[i]!)} alt="" loading="lazy" /> : <span key={i} />))}
      </div>
      <div className="col-meta">
        <span className="mono dim">{String(n).padStart(2, '0')} · {label(VISIBILITY, c.visibility)}</span>
        <b>{c.name}</b>
        <span className="col-count">{c.count}<span className="mono"> shots</span></span>
      </div>
    </Link>
  );
}
