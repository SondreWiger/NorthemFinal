import Link from 'next/link';
import { PAGE, activeFilters, facets, listFilms, parseQuery, searchShots } from '@/data';
import { libHref, toggle } from '@/query';
import { FACETS, FOCAL_BANDS, HUES, label } from '@/vocab';
import { StillGrid } from '@/ui/still';
import { PickAll } from '@/ui/tray';
import type { Query } from '@/types';

export default async function Library(props: PageProps<'/'>) {
  const q = parseQuery(await props.searchParams);
  const [{ shots, total }, f, films] = await Promise.all([searchShots(q), facets(), listFilms()]);
  const film = q.film ? films.find((x) => x.id === q.film) : null;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const n = activeFilters(q);

  return (
    <main>
      <section className="lib-hero">
        <div>
          <span className="mono dim">01 · Library</span>
          <h1 className="huge">{film ? film.title : q.q ? <>“{q.q}”</> : 'Every shot'}<i>.</i></h1>
        </div>
        <div className="bignum"><b>{String(total).padStart(3, '0')}</b><span className="mono">{total === 1 ? 'shot' : 'shots'}{n ? ' match' : ' in the library'}</span></div>
      </section>

      <form className="search" action="/" method="get">
        <input name="q" defaultValue={q.q} placeholder="Search film, DP, director, camera, lens, location, how it was shot…" aria-label="Search" />
        {Object.entries(q.facets).map(([k, v]) => <input key={k} type="hidden" name={k} value={v!.join(',')} />)}
        {q.hue.length ? <input type="hidden" name="hue" value={q.hue.join(',')} /> : null}
        {q.film ? <input type="hidden" name="film" value={q.film} /> : null}
        <button className="btn btn-accent">Search</button>
      </form>

      <div className="hues" aria-label="Colour">
        {HUES.map(([k, c]) => (
          <Link key={k} href={libHref(q, { hue: toggle(q.hue, k) })} className="hue" aria-pressed={q.hue.includes(k)} title={k} style={{ ['--c' as string]: c }}>
            <i /><span className="mono">{k}</span>
          </Link>
        ))}
      </div>

      {n ? (
        <div className="chips">
          {chips(q).map(([text, href]) => <Link key={text} href={href} className="chip">{text} <span>×</span></Link>)}
          <Link href="/" className="mono dim">Clear all</Link>
        </div>
      ) : null}

      <div className="lib">
        <div className="rail">
          <input type="checkbox" id="rail-toggle" className="rail-toggle" />
          <label htmlFor="rail-toggle" className="rail-summary mono">Filters{n ? ` · ${n} on` : ''}<span>+</span></label>
          <RailGroup n="01" title="Focal length">
            {FOCAL_BANDS.map(([k, l]) => <Opt key={k} on={q.focal === k} href={libHref(q, { focal: q.focal === k ? '' : k })}>{l}</Opt>)}
          </RailGroup>
          {FACETS.map((fc, i) => (
            <RailGroup key={fc.key} n={String(i + 2).padStart(2, '0')} title={fc.label}>
              {fc.opts.map(([k, l]) => {
                const cur = q.facets[fc.key] ?? [];
                return <Opt key={k} on={cur.includes(k)} href={libHref(q, { facets: { [fc.key]: toggle(cur, k) } })}>{l}</Opt>;
              })}
            </RailGroup>
          ))}
          <RailGroup n={String(FACETS.length + 2)} title="Aspect ratio">
            {f.aspect_ratio.map(([v, c]) => <Opt key={v} on={q.aspect === v} count={c} href={libHref(q, { aspect: q.aspect === v ? '' : v })}>{v}:1</Opt>)}
          </RailGroup>
          <RailGroup n={String(FACETS.length + 3)} title="Camera">
            {f.camera.slice(0, 12).map(([v, c]) => <Opt key={v} on={q.camera === v} count={c} href={libHref(q, { camera: q.camera === v ? '' : v })}>{v}</Opt>)}
          </RailGroup>
          <RailGroup n={String(FACETS.length + 4)} title="Lens">
            {f.lens.slice(0, 12).map(([v, c]) => <Opt key={v} on={q.lens === v} count={c} href={libHref(q, { lens: q.lens === v ? '' : v })}>{v}</Opt>)}
          </RailGroup>
          {f.film_stock.length ? (
            <RailGroup n={String(FACETS.length + 5)} title="Film stock">
              {f.film_stock.slice(0, 8).map(([v, c]) => <Opt key={v} on={q.stock === v} count={c} href={libHref(q, { stock: q.stock === v ? '' : v })}>{v}</Opt>)}
            </RailGroup>
          ) : null}
          <RailGroup n={String(FACETS.length + 6)} title="Tags">
            <div className="tagcloud">{f.tags.slice(0, 30).map(([v]) => <Link key={v} href={libHref(q, { tag: q.tag === v ? '' : v })} className="pill" aria-pressed={q.tag === v}>{v}</Link>)}</div>
          </RailGroup>
        </div>

        <section className="results">
          <div className="row between results-bar">
            <div className="row">
              <span className="mono dim">Sort</span>
              {(['new', 'film', 'focal'] as const).map((s) => <Link key={s} href={libHref(q, { sort: s })} className="seg" aria-current={q.sort === s ? 'true' : undefined}>{s === 'new' ? 'Newest' : s === 'film' ? 'Film' : 'Focal length'}</Link>)}
            </div>
            <PickAll ids={shots.map((s) => s.id)} label="Pick all on this page" />
          </div>
          {shots.length ? <StillGrid shots={shots} /> : (
            <div className="empty">
              <b className="huge">Nothing<i>.</i></b>
              <p className="muted">No shot matches all of that. Take a filter off, or <Link href="/add">add the film you’re thinking of</Link>.</p>
            </div>
          )}
          {pages > 1 ? (
            <nav className="pager">
              {q.page > 1 ? <Link className="btn btn-sm" href={libHref(q, { page: q.page - 1 })}>← Prev</Link> : <span />}
              <span className="mono">{q.page} / {pages}</span>
              {q.page < pages ? <Link className="btn btn-sm" href={libHref(q, { page: q.page + 1 })}>Next →</Link> : <span />}
            </nav>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function RailGroup({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="rg">
      <h3><span className="mono">{n.padStart(2, '0')}</span>{title}</h3>
      <div className="opts">{children}</div>
    </div>
  );
}

function Opt({ on, href, count, children }: { on: boolean; href: string; count?: number; children: React.ReactNode }) {
  return <Link href={href} className="opt" aria-pressed={on} scroll={false}><span>{children}</span>{count != null ? <i>{count}</i> : null}</Link>;
}

function chips(q: Query): [string, string][] {
  const out: [string, string][] = [];
  if (q.q) out.push([`“${q.q}”`, libHref(q, { q: '' })]);
  if (q.film) out.push(['This film', libHref(q, { film: '' })]);
  for (const h of q.hue) out.push([h, libHref(q, { hue: q.hue.filter((x) => x !== h) })]);
  if (q.focal) out.push([FOCAL_BANDS.find(([k]) => k === q.focal)![1], libHref(q, { focal: '' })]);
  if (q.aspect) out.push([`${q.aspect}:1`, libHref(q, { aspect: '' })]);
  if (q.camera) out.push([q.camera, libHref(q, { camera: '' })]);
  if (q.lens) out.push([q.lens, libHref(q, { lens: '' })]);
  if (q.stock) out.push([q.stock, libHref(q, { stock: '' })]);
  if (q.tag) out.push([`#${q.tag}`, libHref(q, { tag: '' })]);
  for (const fc of FACETS) for (const v of q.facets[fc.key] ?? []) out.push([label(fc.opts, v)!, libHref(q, { facets: { [fc.key]: (q.facets[fc.key] ?? []).filter((x) => x !== v) } })]);
  return out;
}

