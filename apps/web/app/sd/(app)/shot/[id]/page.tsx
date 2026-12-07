import { Fragment } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getShot, stillUrl } from '@/shots/data';
import { filterHref } from '@/shots/query';
import {
  ANGLE, COLOUR_TONE, COMPOSITION, FILM_KIND, FRAME_SIZE, HUES, INT_EXT, LENS_TYPE, LIGHT_DIRECTION, LIGHT_KEY,
  LIGHT_QUALITY, LIGHT_SOURCE, MOVEMENT, SHOT_TYPE, TIME_OF_DAY, FOCAL_BANDS, label,
} from '@/shots/vocab';
import { PickButton } from '@/shots/ui/tray';
import type { FacetKey } from '@/shots/vocab';

export async function generateMetadata(props: PageProps<'/sd/shot/[id]'>): Promise<Metadata> {
  const r = await getShot((await props.params).id);
  return { title: r ? `${r.shot.film.title}${r.shot.scene ? ` · ${r.shot.scene}` : ''}` : 'Shot' };
}

type Row = [label: string, value: React.ReactNode, href?: string];

export default async function ShotPage(props: PageProps<'/sd/shot/[id]'>) {
  const r = await getShot((await props.params).id);
  if (!r) notFound();
  const { shot: s, film, siblings, canEdit } = r;
  const fac = (key: FacetKey, v: string | null) => (v ? filterHref({ facets: { [key]: [v] } }) : undefined);
  const band = s.focal_mm ? FOCAL_BANDS.find(([, , lo, hi]) => s.focal_mm! >= lo && s.focal_mm! <= hi)?.[0] : null;

  const groups: { title: string; rows: Row[] }[] = [
    { title: 'Camera', rows: [
      ['Camera', s.camera ?? film.camera, s.camera ? filterHref({ camera: s.camera }) : undefined],
      ['Lens', s.lens ?? film.lenses, s.lens ? filterHref({ lens: s.lens }) : undefined],
      ['Lens type', label(LENS_TYPE, s.lens_type), fac('lens_type', s.lens_type)],
      ['Shutter', s.shutter], ['ISO / EI', s.iso], ['Frame rate', s.fps ? `${Number(s.fps)} fps` : null],
      ['Filters', s.filters], ['Film stock', s.film_stock, s.film_stock ? filterHref({ stock: s.film_stock }) : undefined],
    ] },
    { title: 'Framing', rows: [
      ['Shot size', label(FRAME_SIZE, s.frame_size), fac('frame_size', s.frame_size)], ['Shot type', label(SHOT_TYPE, s.shot_type), fac('shot_type', s.shot_type)],
      ['Angle', label(ANGLE, s.angle), fac('angle', s.angle)], ['Composition', label(COMPOSITION, s.composition), fac('composition', s.composition)],
      ['Movement', label(MOVEMENT, s.movement), fac('movement', s.movement)], ['People', s.people],
    ] },
    { title: 'Lighting', rows: [
      ['Key', label(LIGHT_KEY, s.light_key), fac('light_key', s.light_key)], ['Quality', label(LIGHT_QUALITY, s.light_quality), fac('light_quality', s.light_quality)],
      ['Direction', label(LIGHT_DIRECTION, s.light_direction), fac('light_direction', s.light_direction)], ['Source', label(LIGHT_SOURCE, s.light_source), fac('light_source', s.light_source)],
      ['Colour tone', label(COLOUR_TONE, s.colour_tone), fac('colour_tone', s.colour_tone)],
    ] },
    { title: 'Location', rows: [
      ['Int / ext', label(INT_EXT, s.int_ext), fac('int_ext', s.int_ext)], ['Time of day', label(TIME_OF_DAY, s.time_of_day), fac('time_of_day', s.time_of_day)],
      ['Location', s.location], ['Setting', s.location_type],
    ] },
    { title: 'Credits', rows: [
      ['Kind', label(FILM_KIND, film.kind)], ['Director', film.director], ['Cinematographer', film.cinematographer],
      ['Production design', film.production_designer], ['Costume', film.costume_designer], ['Gaffer', film.gaffer],
      ['Colourist', film.colourist], ['Editor', film.editor], ['Studio', film.studio], ['Country', film.country],
      ['Timecode', s.timecode],
    ] },
  ];
  const hue = HUES.find(([k]) => k === s.hue);
  const strip = [s, ...siblings];
  const aspect = s.aspect_ratio || film.aspect_ratio;

  return (
    <div className="viewer">
      <section className="stage">
        <div className="stage-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stillUrl(s.storage_path)} alt={`${s.film.title}${s.scene ? `: ${s.scene}` : ''}`} />
        </div>
        {strip.length > 1 ? (
          <nav className="filmstrip" aria-label={`More from ${film.title}`}>
            {strip.map((x) => (
              <Link key={x.id} href={`/shot/${x.id}`} aria-current={x.id === s.id ? 'true' : undefined} scroll={false}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stillUrl(x.storage_path)} alt="" loading="lazy" />
              </Link>
            ))}
          </nav>
        ) : null}
      </section>

      <aside className="inspector">
        <Link href={`/films/${film.id}`} className="film-link">{film.title}{film.year ? ` (${film.year})` : ''}</Link>
        <h1>{s.scene || 'Untitled still'}</h1>
        {s.description ? <p className="prose dim">{s.description}</p> : null}
        <div className="actions">
          <PickButton id={s.id} />
          <a className="btn btn-sm" href={stillUrl(s.storage_path)} target="_blank" rel="noreferrer" download>Full size</a>
          {canEdit ? <Link className="btn btn-sm" href={`/shot/${s.id}/edit`}>Edit</Link> : null}
        </div>

        <div className="keyfacts">
          <Link href={band ? filterHref({ focal: band }) : '#'}><b>{s.focal_mm ? `${Number(s.focal_mm)}mm` : '—'}</b><span>Focal</span></Link>
          <div><b>{s.aperture || '—'}</b><span>Aperture</span></div>
          <Link href={fac('frame_size', s.frame_size) ?? '#'}><b>{s.frame_size ? s.frame_size.toUpperCase() : '—'}</b><span>Shot size</span></Link>
          <Link href={aspect ? filterHref({ aspect }) : '#'}><b>{aspect ? `${aspect}:1` : '—'}</b><span>Aspect</span></Link>
        </div>

        {s.palette.length ? (
          <div className="sec">
            <span className="label">Palette{hue ? <> · <Link href={filterHref({ hue: [hue[0]] })}>more {hue[0]}</Link></> : null}</span>
            <div className="pal">{s.palette.map((c) => <i key={c} style={{ background: c }} title={c} />)}</div>
            <div className="pal-hex">{s.palette.map((c) => <span key={c}>{c.toUpperCase()}</span>)}</div>
          </div>
        ) : null}

        {s.how || s.lighting_notes ? (
          <div className="sec">
            <span className="label">How it was shot</span>
            {s.how ? <p className="prose">{s.how}</p> : null}
            {s.lighting_notes ? <p className="prose">{s.lighting_notes}</p> : null}
          </div>
        ) : null}

        {groups.map((g) => {
          const rows = g.rows.filter(([, v]) => v != null && v !== '');
          if (!rows.length) return null;
          return (
            <div key={g.title} className="sec">
              <span className="label">{g.title}</span>
              <dl className="kv">
                {rows.map(([k, v, href]) => <Fragment key={k}><dt>{k}</dt><dd>{href ? <Link href={href}>{v}</Link> : v}</dd></Fragment>)}
              </dl>
            </div>
          );
        })}

        {s.tags.length ? (
          <div className="sec">
            <span className="label">Tags</span>
            <div className="chips">{s.tags.map((t) => <Link key={t} className="chip" href={filterHref({ tag: t })}>{t}</Link>)}</div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
