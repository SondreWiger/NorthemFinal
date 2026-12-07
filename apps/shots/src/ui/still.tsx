import Link from 'next/link';
import { stillUrl } from '@/data';
import { FRAME_SIZE, LIGHT_KEY, label } from '@/vocab';
import type { Shot } from '@/types';
import { Pick } from './tray';

/** One still in a grid: picture, pick box, and the numbers on hover. */
export function Still({ shot, index }: { shot: Shot; index?: number }) {
  const ar = shot.width && shot.height ? `${shot.width} / ${shot.height}` : '16 / 9';
  return (
    <Link href={`/shot/${shot.id}`} className="still" style={{ ['--ar' as string]: ar }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={stillUrl(shot.storage_path)} alt={`${shot.film.title}${shot.scene ? `: ${shot.scene}` : ''}`} loading={index != null && index < 8 ? 'eager' : 'lazy'} />
      <Pick id={shot.id} />
      <div className="still-meta">
        <b>{shot.film.title}{shot.film.year ? <span> {shot.film.year}</span> : null}</b>
        <span className="mono">
          {[shot.focal_mm ? `${Number(shot.focal_mm)}mm` : null, shot.aperture, label(FRAME_SIZE, shot.frame_size), label(LIGHT_KEY, shot.light_key)].filter(Boolean).join(' · ') || shot.film.cinematographer || ' '}
        </span>
      </div>
      {shot.palette.length ? <div className="still-pal">{shot.palette.slice(0, 5).map((c) => <i key={c} style={{ background: c }} />)}</div> : null}
    </Link>
  );
}

export function StillGrid({ shots, big }: { shots: Shot[]; big?: boolean }) {
  return <div className={`stills ${big ? 'big' : ''}`}>{shots.map((s, i) => <Still key={s.id} shot={s} index={i} />)}</div>;
}
