import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { reviewQueue, session } from '@/shots/data';
import { PackCard } from '@/shots/ui/pack';
import { ReviewForm } from '@/shots/ui/review';

export const metadata: Metadata = { title: 'Review' };

export default async function Review() {
  const { me } = await session();
  if (!me.moderator) notFound();
  const { packs, films, recent } = await reviewQueue();
  return (
    <main className="page narrow">
      <header className="pagehead">
        <div>
          <h1>Review</h1>
          <p className="dim">Packs and films waiting to go public, oldest first. Approved stills show up in everyone’s library; a rejection goes back to the sender with your reason.</p>
        </div>
      </header>
      {packs.length || films.length ? (
        <div className="packs">
          {packs.map((p) => <PackCard key={p.id} p={p} showSubmitter><ReviewForm id={p.id} kind="pack" /></PackCard>)}
          {films.map((f) => (
            <article key={f.id} className="pack">
              <header className="pack-head">
                <div className="grow">
                  <Link href={`/films/${f.id}`} className="pack-film">{f.title}{f.year ? ` (${f.year})` : ''}</Link>
                  <div className="dim small">Film made public by {f.submitter}{f.director ? ` · dir. ${f.director}` : ''}</div>
                </div>
              </header>
              {f.synopsis ? <p className="pack-note">{f.synopsis}</p> : null}
              <ReviewForm id={f.id} kind="film" />
            </article>
          ))}
        </div>
      ) : (
        <div className="empty"><b>Nothing waiting.</b><span>New packs show up here as soon as they’re sent.</span></div>
      )}
      {recent.length ? (
        <section className="sect">
          <h2>Recently reviewed</h2>
          <div className="packs">{recent.map((p) => <PackCard key={p.id} p={p} showSubmitter />)}</div>
        </section>
      ) : null}
    </main>
  );
}
