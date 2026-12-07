import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getShot, stillUrl } from '@/data';
import { filterHref } from '@/query';
import {
  ANGLE, COLOUR_TONE, COMPOSITION, FILM_KIND, FRAME_SIZE, HUES, INT_EXT, LENS_TYPE, LIGHT_DIRECTION, LIGHT_KEY,
  LIGHT_QUALITY, LIGHT_SOURCE, MOVEMENT, SHOT_TYPE, TIME_OF_DAY, FOCAL_BANDS, label,
} from '@/vocab';
import { StillGrid } from '@/ui/still';
import { PickButton } from '@/ui/tray';
import type { FacetKey } from '@/vocab';

export async function generateMetadata(props: PageProps<'/shot/[id]'>): Promise<Metadata> {
  const r = await getShot((await props.params).id);
  return { title: r ? `${r.shot.film.title}${r.shot.scene ? ` · ${r.shot.scene}` : ''}` : 'Shot' };
}

type Row = [label: string, value: React.ReactNode, href?: string];

export default async function ShotPage(props: PageProps<'/shot/[id]'>) {
  const r = await getShot((await props.params).id);
  if (!r) notFound();
  const { shot: s, film, siblings, canEdit } = r;
  const fac = (key: FacetKey, v: string | null) => (v ? filterHref({ facets: { [key]: [v] } }) : undefined);
  const band = s.focal_mm ? FOCAL_BANDS.find(([, , lo, hi]) => s.focal_mm! >= lo && s.focal_mm! <= hi)?.[0] : null;

  const groups: { n: string; title: string; rows: Row[] }[] = [
    { n: '01', title: 'Camera', rows: [
      ['Camera', s.camera ?? film.camera, s.camera ? filterHref({ camera: s.camera }) : undefined],
      ['Lens', s.lens ?? film.lenses, s.lens ? filterHref({ lens: s.lens }) : undefined],
      ['Lens type', label(LENS_TYPE, s.lens_type), fac('lens_type', s.lens_type)],
      ['Shutter', s.shutter], ['ISO / EI', s.iso], ['Frame rate', s.fps ? `${Number(s.fps)} fps` : null],
      ['Filters', s.filters], ['Film stock', s.film_stock, s.film_stock ? filterHref({ stock: s.film_stock }) : undefined],
      ['Aspect ratio', s.aspect_ratio ? `${s.aspect_ratio}:1` : film.aspect_ratio ? `${film.aspect_ratio}:1` : null, s.aspect_ratio ? filterHref({ aspect: s.aspect_ratio }) : undefined],
    ] },
    { n: '02', title: 'Framing', rows: [
      ['Size', label(FRAME_SIZE, s.frame_size), fac('frame_size', s.frame_size)], ['Type', label(SHOT_TYPE, s.shot_type), fac('shot_type', s.shot_type)],
      ['Angle', label(ANGLE, s.angle), fac('angle', s.angle)], ['Composition', label(COMPOSITION, s.composition), fac('composition', s.composition)],
      ['Movement', label(MOVEMENT, s.movement), fac('movement', s.movement)], ['People in frame', s.people],
    ] },
    { n: '03', title: 'Light', rows: [
      ['Lighting', label(LIGHT_KEY, s.light_key), fac('light_key', s.light_key)], ['Quality', label(LIGHT_QUALITY, s.light_quality), fac('light_quality', s.light_quality)],
      ['Direction', label(LIGHT_DIRECTION, s.light_direction), fac('light_direction', s.light_direction)], ['Source', label(LIGHT_SOURCE, s.light_source), fac('light_source', s.light_source)],
    ] },
    { n: '04', title: 'Place and time', rows: [
      ['Int / ext', label(INT_EXT, s.int_ext), fac('int_ext', s.int_ext)], ['Time of day', label(TIME_OF_DAY, s.time_of_day), fac('time_of_day', s.time_of_day)],
      ['Location', s.location], ['Kind of place', s.location_type],
    ] },
    { n: '05', title: 'Film', rows: [
      ['Film', <Link key="f" href={`/films/${film.id}`}>{film.title}{film.year ? ` (${film.year})` : ''}</Link>],
      ['Kind', label(FILM_KIND, film.kind)], ['Director', film.director], ['Cinematographer', film.cinematographer],
      ['Production design', film.production_designer], ['Costume', film.costume_designer], ['Gaffer', film.gaffer],
      ['Colourist', film.colourist], ['Editor', film.editor], ['Studio', film.studio], ['Country', film.country],
      ['Timecode', s.timecode],
    ] },
  ];
  const hue = HUES.find(([k]) => k === s.hue);

  return (
    <main>
      <figure className="hero-still" style={{ ['--ar' as string]: s.width && s.height ? `${s.width} / ${s.height}` : '16 / 9' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stillUrl(s.storage_path)} alt={`${s.film.title}${s.scene ? `: ${s.scene}` : ''}`} />
      </figure>

      <section className="shot-head">
        <div>
          <Link href={`/films/${film.id}`} className="mono dim">{film.title}{film.year ? ` · ${film.year}` : ''}{film.cinematographer ? ` · DP ${film.cinematographer}` : ''}</Link>
          <h1 className="huge">{s.scene || film.title}<i>.</i></h1>
          {s.description ? <p className="lede">{s.description}</p> : null}
        </div>
        <div className="shot-actions">
          <PickButton id={s.id} />
          <a className="btn" href={stillUrl(s.storage_path)} target="_blank" rel="noreferrer" download>Full size ↗</a>
          {canEdit ? <Link className="btn" href={`/shot/${s.id}/edit`}>Edit</Link> : null}
        </div>
      </section>

      <section className="numbers">
        <Link className="num" href={band ? filterHref({ focal: band }) : '#'}><b>{s.focal_mm ? Number(s.focal_mm) : '—'}</b><span className="mono">mm focal</span></Link>
        <div className="num"><b>{s.aperture || '—'}</b><span className="mono">aperture</span></div>
        <Link className="num" href={fac('frame_size', s.frame_size) ?? '#'}><b>{s.frame_size ? s.frame_size.toUpperCase() : '—'}</b><span className="mono">{label(FRAME_SIZE, s.frame_size) ?? 'frame size'}</span></Link>
        <Link className="num" href={s.aspect_ratio ? filterHref({ aspect: s.aspect_ratio }) : '#'}><b>{s.aspect_ratio || film.aspect_ratio || '—'}</b><span className="mono">aspect : 1</span></Link>
      </section>

      {s.palette.length ? (
        <section className="palette">
          {s.palette.map((c) => <div key={c} style={{ background: c }}><span className="mono">{c}</span></div>)}
          {hue ? <Link href={filterHref({ hue: [hue[0]] })} className="pal-more mono">More {hue[0]} shots →</Link> : null}
        </section>
      ) : null}

      {s.how || s.lighting_notes ? (
        <section className="how">
          <span className="mono">06 · How it was shot</span>
          {s.how ? <p>{s.how}</p> : null}
          {s.lighting_notes ? <p className="muted">{s.lighting_notes}</p> : null}
        </section>
      ) : null}

      <section className="spec">
        {groups.map((g) => {
          const rows = g.rows.filter(([, v]) => v != null && v !== '');
          if (!rows.length) return null;
          return (
            <div key={g.n} className="spec-g">
              <h2><span className="mono">{g.n}</span>{g.title}</h2>
              <dl>
                {rows.map(([k, v, href]) => (
                  <div key={k}><dt className="mono">{k}</dt><dd>{href ? <Link href={href}>{v}</Link> : v}</dd></div>
                ))}
              </dl>
            </div>
          );
        })}
        {s.colour_tone || s.tags.length ? (
          <div className="spec-g">
            <h2><span className="mono">07</span>Tone and tags</h2>
            <div className="tagcloud">
              {s.colour_tone ? <Link className="pill accent" href={fac('colour_tone', s.colour_tone)!}>{label(COLOUR_TONE, s.colour_tone)}</Link> : null}
              {s.tags.map((t) => <Link key={t} className="pill" href={filterHref({ tag: t })}>{t}</Link>)}
            </div>
          </div>
        ) : null}
      </section>

      {siblings.length ? (
        <section className="sect">
          <h2>More from {film.title} <span className="mono">{siblings.length}</span></h2>
          <StillGrid shots={siblings} />
        </section>
      ) : null}
    </main>
  );
}
