import Link from 'next/link';
import { PAGE, activeFilters, facets, listFilms, noteCounts, parseQuery, searchShots, session } from '@/shots/data';
import { FirstRun } from '@/shots/ui/first-run';
import { libHref, toggle } from '@/shots/query';
import { FACETS, FOCAL_BANDS, HUES, label } from '@/shots/vocab';
import { StillGrid } from '@/shots/ui/still';
import { PickAll } from '@/shots/ui/tray';
import { SortSelect } from '@/shots/ui/sort';
import type { Query } from '@/shots/types';

export default async function Library(props: PageProps<'/sd'>) {
  const q = parseQuery(await props.searchParams);
  const [{ shots, total }, f, films, { me }] = await Promise.all([searchShots(q), facets(), listFilms(), session()]);
  const notes = await noteCounts(shots.map((s) => s.id));
  const film = q.film ? films.find((x) => x.id === q.film) : null;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const n = activeFilters(q);
  const on = (k: string) => (q.facets[k as keyof Query['facets']] ?? []).length > 0;

  return (
    <div className="lib">
      <input type="checkbox" id="ftoggle" className="ftoggle" />
      <aside className="side" aria-label="Filters">
        <div className="side-h">
          <span>Filters</span>
          {n ? <Link href="/" className="dim">Clear all</Link> : null}
        </div>
        <div className="fgroup">
          <div className="label">Colour</div>
          <div className="swatches">
            {HUES.map(([k, c]) => (
              <Link key={k} href={libHref(q, { hue: toggle(q.hue, k) })} className="sw" aria-pressed={q.hue.includes(k)} title={k} aria-label={k} scroll={false} style={{ ['--c' as string]: c }} />
            ))}
          </div>
        </div>
        <Group title="Focal length" open>
          {FOCAL_BANDS.map(([k, l]) => <Opt key={k} on={q.focal === k} href={libHref(q, { focal: q.focal === k ? '' : k })}>{l}</Opt>)}
        </Group>
        {FACETS.map((fc, i) => (
          <Group key={fc.key} title={fc.label} open={i < 3 || on(fc.key)}>
            {fc.opts.map(([k, l]) => {
              const cur = q.facets[fc.key] ?? [];
              return <Opt key={k} on={cur.includes(k)} href={libHref(q, { facets: { [fc.key]: toggle(cur, k) } })}>{l}</Opt>;
            })}
          </Group>
        ))}
        <Group title="Aspect ratio" open={!!q.aspect}>
          {f.aspect_ratio.map(([v, c]) => <Opt key={v} on={q.aspect === v} count={c} href={libHref(q, { aspect: q.aspect === v ? '' : v })}>{v}:1</Opt>)}
        </Group>
        <Group title="Camera" open={!!q.camera}>
          {f.camera.slice(0, 12).map(([v, c]) => <Opt key={v} on={q.camera === v} count={c} href={libHref(q, { camera: q.camera === v ? '' : v })}>{v}</Opt>)}
        </Group>
        <Group title="Lens" open={!!q.lens}>
          {f.lens.slice(0, 12).map(([v, c]) => <Opt key={v} on={q.lens === v} count={c} href={libHref(q, { lens: q.lens === v ? '' : v })}>{v}</Opt>)}
        </Group>
        {f.film_stock.length ? (
          <Group title="Film stock" open={!!q.stock}>
            {f.film_stock.slice(0, 8).map(([v, c]) => <Opt key={v} on={q.stock === v} count={c} href={libHref(q, { stock: q.stock === v ? '' : v })}>{v}</Opt>)}
          </Group>
        ) : null}
        <Group title="Tags" open={!!q.tag}>
          {f.tags.slice(0, 24).map(([v, c]) => <Opt key={v} on={q.tag === v} count={c} href={libHref(q, { tag: q.tag === v ? '' : v })}>{v}</Opt>)}
        </Group>
      </aside>

      <main className="main">
        <div className="toolbar">
          <label htmlFor="ftoggle" className="btn btn-sm mobile-filters">Filters{n ? ` (${n})` : ''}</label>
          <span className="count">{film ? <><b>{film.title}</b> · </> : null}{total.toLocaleString('en')} {total === 1 ? 'still' : 'stills'}</span>
          <div className="filterchips">
            {chips(q).map(([text, href]) => <Link key={text} href={href} className="chip" scroll={false}>{text}<span aria-hidden>×</span></Link>)}
          </div>
          <PickAll ids={shots.map((s) => s.id)} label="Select page" />
          <SortSelect value={q.sort} hrefs={{ new: libHref(q, { sort: 'new' }), film: libHref(q, { sort: 'film' }), focal: libHref(q, { sort: 'focal' }) }} />
        </div>
        <FirstRun name={me.name} />
        {shots.length ? <StillGrid shots={shots} notes={notes} /> : (
          <div className="empty">
            <p><b>No stills match these filters.</b></p>
            <p className="dim">Remove a filter, or <Link href="/add">add the film you have in mind</Link>.</p>
          </div>
        )}
        {pages > 1 ? (
          <nav className="pager">
            {q.page > 1 ? <Link className="btn btn-sm" href={libHref(q, { page: q.page - 1 })}>Previous</Link> : <span />}
            <span className="dim">Page {q.page} of {pages}</span>
            {q.page < pages ? <Link className="btn btn-sm" href={libHref(q, { page: q.page + 1 })}>Next</Link> : <span />}
          </nav>
        ) : null}
      </main>
    </div>
  );
}

function Group({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="fgroup" open={open}>
      <summary>{title}</summary>
      <div className="opts">{children}</div>
    </details>
  );
}

function Opt({ on, href, count, children }: { on: boolean; href: string; count?: number; children: React.ReactNode }) {
  return (
    <Link href={href} className="opt" aria-pressed={on} scroll={false}>
      <span className="box" /><span className="t">{children}</span>{count != null ? <i>{count}</i> : null}
    </Link>
  );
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
  if (q.tag) out.push([q.tag, libHref(q, { tag: '' })]);
  for (const fc of FACETS) for (const v of q.facets[fc.key] ?? []) out.push([label(fc.opts, v)!, libHref(q, { facets: { [fc.key]: (q.facets[fc.key] ?? []).filter((x) => x !== v) } })]);
  return out;
}
