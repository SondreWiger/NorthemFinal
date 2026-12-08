import Link from 'next/link';
import { thumbUrl } from '@/shots/data';
import type { Shot } from '@/shots/types';
import { Pick } from './tray';
import { StatusPill } from './pack';

const ratio = (s: Shot) => (s.width && s.height ? s.width / s.height : 16 / 9);

/** One still in a justified row: the picture, a pick box, and the basics on hover. */
export function Still({ shot, index, extra, notes }: { shot: Shot; index?: number; extra?: React.ReactNode; notes?: number }) {
  const a = ratio(shot);
  const tech = [shot.focal_mm ? `${Number(shot.focal_mm)}mm` : null, shot.aperture].filter(Boolean).join(' ');
  return (
    <div className="cell" style={{ ['--a' as string]: a.toFixed(3) }}>
      <Link href={`/shot/${shot.id}`} className="still" style={{ ['--ar' as string]: a.toFixed(3) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbUrl(shot)} alt={`${shot.film.title}${shot.scene ? `: ${shot.scene}` : ''}`} loading={index != null && index < 12 ? 'eager' : 'lazy'} />
        <span className="cap">
          <b>{shot.film.title}{shot.film.year ? ` (${shot.film.year})` : ''}</b>
          {tech ? <span className="tech">{tech}</span> : null}
        </span>
      </Link>
      {shot.review_status && shot.review_status !== 'approved' ? <StatusPill s={shot.review_status} /> : null}
      <Pick id={shot.id} />
      {notes ? <span className="nbadge" title={`${notes} ${notes === 1 ? 'note' : 'notes'}`}>✎ {notes}</span> : null}
      {extra}
    </div>
  );
}

export function StillGrid({ shots, large, notes }: { shots: Shot[]; large?: boolean; notes?: Record<string, number> }) {
  return <div className={`grid ${large ? 'lg' : ''}`}>{shots.map((s, i) => <Still key={s.id} shot={s} index={i} notes={notes?.[s.id]} />)}</div>;
}
