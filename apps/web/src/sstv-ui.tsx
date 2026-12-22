// Building blocks for the Spoke Society TV pages (app/sstv). Styles live in
// app/sstv/site.css under the v- prefix.
import type { ReactNode } from 'react';
import type { Person, Project } from '@northem/core/types';
import type { RosterMember } from '@northem/core/queries';
import { KIND_LABEL } from '@northem/core/format';
import { initials, sportName, sportOf, type SstvVideo } from './sstv';

const pad = (n: number) => String(n).padStart(2, '0');

/** Page top for inner pages: mono kicker, huge leaning title, an optional real count. */
export function VTop({ kicker, title, count, intro }: { kicker: string; title: string; count?: number; intro?: ReactNode }) {
  return (
    <header className="v-wrap v-top">
      <p className="v-mono v-top-k">{kicker}</p>
      <div className="v-top-row">
        <h1 className="v-h2 v-top-h">{title}</h1>
        {count !== undefined ? <span className="v-top-n" aria-label={`${count} in total`}>{pad(count)}</span> : null}
      </div>
      {intro ? <p className="v-lede v-top-intro">{intro}</p> : null}
    </header>
  );
}

/** A portrait: the photo, or the rider's initials on a plate in their sport colour. */
export function Portrait({ person, big }: { person: Pick<Person, 'name' | 'photo_url' | 'known_for'>; big?: boolean }) {
  const sport = sportOf(person.known_for);
  return (
    <span className={`v-portrait${big ? ' v-portrait-big' : ''}`} data-sport={sport ?? undefined}>
      {person.photo_url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={person.photo_url} alt="" />
        : <span className="v-initials" aria-hidden="true">{initials(person.name)}</span>}
    </span>
  );
}

export function RiderGrid({ riders, numbered = true }: { riders: RosterMember[]; numbered?: boolean }) {
  return (
    <ol className="v-riders" data-stagger>
      {riders.map((m, i) => {
        const sport = sportOf(m.person.known_for);
        return (
          <li key={m.person.id} data-sport={sport ?? undefined}>
            <a href={`/people/${m.person.slug}`}>
              <Portrait person={m.person} />
              {numbered ? <span className="v-no v-rider-no">{pad(i + 1)}</span> : null}
              <strong>{m.person.name}</strong>
              <small className="v-mono">{sport ? m.person.known_for ?? sportName(sport) : 'Rider'}</small>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

export function CrewList({ crew }: { crew: RosterMember[] }) {
  return (
    <ul className="v-crew" data-stagger>
      {crew.map((m) => (
        <li key={m.person.id}>
          <a href={`/people/${m.person.slug}`}>
            <Portrait person={m.person} />
            <strong>{m.person.name}</strong>
            <span className="v-mono">{m.jobs.join(' / ')}</span>
            <i aria-hidden="true">→</i>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Edits and series made in admin (projects in the SSTV division). */
export function EditList({ projects }: { projects: Project[] }) {
  return (
    <ol className="v-edits" data-stagger>
      {projects.map((p, i) => {
        const sport = sportOf(p.genres.join(' '), p.logline, p.title);
        const img = p.cover_url || p.poster_url;
        return (
          <li key={p.id} data-sport={sport ?? undefined}>
            <a href={`/p/${p.slug}`}>
              <span className="v-edit-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img ? <img src={img} alt="" /> : <span className="v-edit-plate" aria-hidden="true">{p.title}</span>}
              </span>
              <span className="v-no">{pad(i + 1)}</span>
              <span className="v-edit-txt">
                <small className="v-mono">{[sportName(sport), KIND_LABEL[p.kind], p.year, p.locations[0]].filter(Boolean).join(' / ')}</small>
                <strong>{p.title}</strong>
                {p.logline ? <em>{p.logline}</em> : null}
              </span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/Oslo' });
};

/** Latest YouTube uploads, or clearly marked empty slots until the channel is connected. */
export function VideoGrid({ videos, slots = 6 }: { videos: SstvVideo[]; slots?: number }) {
  if (videos.length) {
    return (
      <ol className="v-grid" data-stagger>
        {videos.map((v, i) => (
          <li key={v.id} className={i === 0 ? 'v-lead' : undefined}>
            <a href={v.url}>
              <span className="v-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.thumb} alt="" loading={i < 3 ? 'eager' : 'lazy'} />
                <span className="v-no">{pad(i + 1)}</span>
              </span>
              <strong>{v.title}</strong>
              <small className="v-mono">{fmtDate(v.published)}{v.old ? <span className="v-old"> / Old channel</span> : null}</small>
            </a>
          </li>
        ))}
      </ol>
    );
  }
  const keys = ['mtb', 'ski', 'board'] as const;
  return (
    <>
      <p className="v-placeholder-note v-mono">Placeholder. Videos show up here by themselves once the YouTube channel is connected.</p>
      <ol className="v-grid v-grid-empty" data-stagger>
        {Array.from({ length: slots }, (_, i) => (
          <li key={i} className={i === 0 ? 'v-lead' : undefined}>
            <div>
              <span className="v-thumb v-thumb-empty" data-sport={keys[i % 3]}>
                <span className="v-no">{pad(i + 1)}</span>
                <span className="v-slot">{sportName(keys[i % 3]!)}</span>
              </span>
              <strong>Video {pad(i + 1)}</strong>
              <small className="v-mono">Placeholder</small>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

export function SubscribeSlab({ url }: { url: string | null }) {
  return (
    <section id="subscribe" className="v-sub" aria-labelledby="sub-h">
      <div className="v-wrap">
        <h2 id="sub-h" className="v-sub-h">Subscribe</h2>
        <div className="v-sub-foot">
          <p>New videos from the trail, the park and the backcountry.</p>
          {url
            ? <a className="v-btn v-btn-ink" href={url}>Subscribe on YouTube</a>
            : <span className="v-btn v-btn-ink" aria-disabled="true">Channel link coming</span>}
        </div>
      </div>
    </section>
  );
}
