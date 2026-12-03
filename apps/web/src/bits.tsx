import type { ReactNode } from 'react';
import type { CastingFeed } from '@northem/core/casting';
import type { Division, Project, SiteKey } from '@northem/core/types';
import { KIND_LABEL } from '@northem/core/format';
import { Poster } from '@northem/ui/poster';
import { projectHref } from '@northem/ui/public';
/** A headline whose lines rise into place on load. Pure CSS, see .k-line in shell.css. */
export function Kinetic({ lines, className, as: Tag = 'h1' }: { lines: ReactNode[]; className?: string; as?: 'h1' | 'h2' }) {
  return (
    <Tag className={`kinetic ${className ?? ''}`}>
      {lines.map((l, i) => <span key={i} className="k-line"><span style={{ ['--i' as string]: i }}>{l}</span></span>)}
    </Tag>
  );
}

/** A slow, endless strip of real items (pauses on hover, stops for reduced motion). */
export function Ticker({ items, className, label }: { items: ReactNode[]; className?: string; label: string }) {
  if (!items.length) return null;
  const row = (hidden: boolean) => (
    <ul className="tk-row" aria-hidden={hidden || undefined}>{items.map((it, i) => <li key={i}>{it}</li>)}</ul>
  );
  return (
    <div className={`tk ${className ?? ''}`} role="region" aria-label={label}>
      <div className="tk-track" style={{ ['--n' as string]: items.length }}>{row(false)}{row(true)}</div>
    </div>
  );
}

/** What Productions is casting, straight from the casting app. */
export function CastingBoard({ feed, limit = 4 }: { feed: CastingFeed; limit?: number }) {
  const prods = feed.productions.filter((p) => p.roles.length).slice(0, limit);
  if (!prods.length) {
    return <p className="cb-empty">Nothing open this week. Make a profile anyway: when a role fits you, we write first.</p>;
  }
  return (
    <ul className="cb" data-stagger>
      {prods.map((p) => (
        <li key={p.id}>
          <a href={p.url}>
            <span className="cb-name">{p.name}</span>
            {p.logline ? <span className="cb-log">{p.logline}</span> : null}
            <span className="cb-roles">{p.roles.map((r) => <span key={r.id}>{r.title}</span>)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}


/** Posters as a mosaic: the first leads big, the rest follow. */
export function Mosaic({ projects, divisions, site }: { projects: Project[]; divisions: Division[]; site: SiteKey }) {
  if (!projects.length) return <p className="x-lede">Nothing public yet. Soon.</p>;
  return (
    <ul className="mosaic" data-stagger>
      {projects.map((p) => (
        <li key={p.id}>
          <a href={projectHref(p, divisions, site)}>
            <Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url || p.cover_url} year={p.year} />
            <span className="mo-cap"><strong>{p.title}</strong> · {KIND_LABEL[p.kind]}{p.year ? `, ${p.year}` : ''}{p.logline ? <><br />{p.logline}</> : null}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
