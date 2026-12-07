import Link from 'next/link';
import { stillUrl } from '../data';
import type { Pack, Review } from '../types';

const LABEL: Record<Review, string> = { pending: 'In review', approved: 'Approved', rejected: 'Rejected' };

export function StatusPill({ s }: { s: Review }) {
  return <span className={`status status-${s}`}>{LABEL[s]}</span>;
}

const date = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** A pack as a row: film, who and when, the stills, and what happened to it. */
export function PackCard({ p, children, showSubmitter }: { p: Pack; children?: React.ReactNode; showSubmitter?: boolean }) {
  return (
    <article className="pack">
      <header className="pack-head">
        <div className="grow">
          <Link href={`/films/${p.film.id}`} className="pack-film">{p.film.title}{p.film.year ? ` (${p.film.year})` : ''}</Link>
          <div className="dim small">
            {p.shots.length} {p.shots.length === 1 ? 'still' : 'stills'}
            {showSubmitter && p.submitter ? <> · sent by {p.submitter}</> : null}
            {' · '}{date(p.created_at)}
            {p.film.review_status === 'pending' ? ' · new film' : ''}
            {p.film.director ? ` · dir. ${p.film.director}` : ''}
            {p.film.imdb_id ? <> · <a href={`https://www.imdb.com/title/${p.film.imdb_id}/`} target="_blank" rel="noreferrer">IMDb ↗</a></> : null}
          </div>
        </div>
        <StatusPill s={p.status} />
      </header>
      {p.note ? <p className="pack-note"><span className="dim">Source: </span>{p.note}</p> : null}
      <div className="pack-strip">
        {p.shots.slice(0, 12).map((s) => (
          <Link key={s.id} href={`/shot/${s.id}`} title={s.scene ?? ''}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stillUrl(s.storage_path)} alt={s.scene ?? ''} loading="lazy" />
          </Link>
        ))}
        {p.shots.length > 12 ? <span className="pack-more">+{p.shots.length - 12}</span> : null}
      </div>
      {p.status === 'rejected' && p.review_note ? <div className="notice notice-bad"><b>Reviewer:</b> {p.review_note}</div> : null}
      {children}
    </article>
  );
}
