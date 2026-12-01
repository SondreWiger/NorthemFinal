import type { Metadata } from 'next';
import { Empty, Notice, PageHeader, Submit } from '@northem/ui/app';
import { nok, chargeState, CHARGE_LABEL, CONDITION_LABEL, POWER_LABEL, INV_POWER, type InvItemRow, type InvStatus } from '@northem/core/inventory';
import { gearBasics, gearSettings, listItems, photoUrls, projectsForPicker, requireGear } from '@/inventory/data';
import { CheckAll, SetToggle } from '@/inventory/client';
import { Code, StatusBadge, Thumb, whereabouts } from '@/inventory/ui';
import { assignProject, checkForm, markCharged, setPower } from './actions';

export const metadata: Metadata = { title: 'Gear' };

const STATUSES: { key: InvStatus | ''; label: string }[] = [
  { key: '', label: 'All' }, { key: 'available', label: 'Available' }, { key: 'booked', label: 'Booked now' }, { key: 'out', label: 'Out' },
  { key: 'overdue', label: 'Overdue' }, { key: 'repair', label: 'In repair' }, { key: 'lost', label: 'Lost' }, { key: 'retired', label: 'Retired' },
];

export default async function Gear(props: PageProps<'/inventory'>) {
  const s = await requireGear('/inventory');
  const sp = await props.searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const filter = {
    q: one('q'), kit: one('kit') !== '' ? Number(one('kit')) : undefined, category: one('category') !== '' ? Number(one('category')) : undefined,
    status: one('status') || undefined, project: one('project') || undefined, holder: one('mine') ? s.userId : undefined,
  };
  const view = one('view') === 'grid' ? 'grid' : 'table';
  const [{ kits, categories }, items, all, projects, settings] = await Promise.all([
    gearBasics(s.org.id), listItems(s.org.id, filter), listItems(s.org.id, { limit: 5000 }), projectsForPicker(s.org.id), gearSettings(s.org.id),
  ]);
  const rows = nest(items);
  const flat = one('flat') === '1';
  const needCharge = all.filter((i) => ['stale', 'never'].includes(chargeState(i, settings.stale_days)) && i.state !== 'retired' && i.state !== 'lost').length;
  const photos = await photoUrls(items.slice(0, 400).map((i) => i.cover_path));
  const count = (st: string) => all.filter((i) => i.status === st).length;
  const value = all.reduce((a, i) => a + Number(i.value_nok ?? 0), 0);
  const mine = all.filter((i) => i.holder_id === s.userId && i.state === 'out');
  const overdue = all.filter((i) => i.status === 'overdue');
  const qs = (patch: Record<string, string>) => {
    const u = new URLSearchParams(Object.fromEntries(Object.entries(sp).filter(([, v]) => typeof v === 'string')) as Record<string, string>);
    u.delete('msg');
    for (const [k, v] of Object.entries(patch)) if (v) u.set(k, v); else u.delete(k);
    const t = u.toString();
    return t ? `/inventory?${t}` : '/inventory';
  };

  return (
    <>
      <PageHeader title="Gear" sub="Every camera, lens, light, cable and case, where it is and who has it."
        actions={<>
          <a className="btn" href="/inventory/scan">Scan</a>
          <a className="btn" href="/inventory/bookings/new">Book gear</a>
          {s.manage ? <a className="btn btn-primary" href="/inventory/new">Add gear</a> : null}
        </>} />
      {one('msg') ? <Notice kind={/could not|need|only|fail|taken|not /i.test(one('msg')) ? 'bad' : 'ok'}>{one('msg')}</Notice> : null}

      <div className="inv-stats">
        <a href={qs({ status: '' })} className="stat"><strong>{all.length}</strong><span>items</span></a>
        <a href={qs({ status: 'available' })} className="stat"><strong>{count('available')}</strong><span>available</span></a>
        <a href={qs({ status: 'out' })} className="stat"><strong>{count('out') + count('overdue')}</strong><span>out</span></a>
        <a href={qs({ status: 'booked' })} className="stat"><strong>{count('booked')}</strong><span>booked now</span></a>
        <a href={qs({ status: 'repair' })} className="stat"><strong>{count('repair')}</strong><span>in repair</span></a>
        {needCharge ? <a href="/inventory/charging" className="stat"><strong>{needCharge}</strong><span>need a charge</span></a> : null}
        {value ? <div className="stat"><strong>{nok(value)}</strong><span>total value</span></div> : null}
      </div>

      {overdue.length || mine.length ? (
        <div className="grid-2" style={{ marginBottom: 20 }}>
          {overdue.length ? (
            <section className="card inv-alert">
              <h2>Overdue ({overdue.length})</h2>
              <ul className="list">
                {overdue.slice(0, 6).map((i) => (
                  <li key={i.id}><Code code={i.code} /><a className="grow" href={`/inventory/${i.code}`}><strong>{i.name}</strong><small>{whereabouts(i)}</small></a></li>
                ))}
              </ul>
            </section>
          ) : null}
          {mine.length ? (
            <section className="card">
              <div className="card-head"><h2>You have {mine.length} out</h2><a className="btn btn-sm" href={qs({ mine: '1' })}>Show</a></div>
              <form action={checkForm} className="stack" style={{ gap: 8 }}>
                <input type="hidden" name="action" value="in" /><input type="hidden" name="back" value="/inventory" />
                <ul className="list">
                  {mine.slice(0, 6).map((i) => (
                    <li key={i.id}>
                      <input type="checkbox" name="item" value={i.id} defaultChecked aria-label={`Return ${i.name}`} />
                      <Code code={i.code} /><a className="grow" href={`/inventory/${i.code}`}><strong>{i.name}</strong><small>{whereabouts(i)}</small></a>
                    </li>
                  ))}
                </ul>
                <div><Submit className="btn btn-sm" pendingText="Checking in…">Check these in</Submit></div>
              </form>
            </section>
          ) : null}
        </div>
      ) : null}

      <form className="inv-filters" method="get" action="/inventory">
        <input className="input" type="search" name="q" defaultValue={filter.q} placeholder="Search name, make, serial, tag or code…" aria-label="Search gear" />
        <select className="input" name="kit" defaultValue={one('kit')} aria-label="Kit">
          <option value="">All kits</option>
          {kits.map((k) => <option key={k.id} value={k.code}>{String(k.code).padStart(2, '0')} {k.name}</option>)}
        </select>
        <select className="input" name="category" defaultValue={one('category')} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name}</option>)}
        </select>
        <select className="input" name="project" defaultValue={one('project')} aria-label="Production">
          <option value="">Any production</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        {one('status') ? <input type="hidden" name="status" value={one('status')} /> : null}
        {view === 'grid' ? <input type="hidden" name="view" value="grid" /> : null}
        <button className="btn">Filter</button>
      </form>
      <div className="row inv-chips">
        {STATUSES.map((st) => <a key={st.key} href={qs({ status: st.key })} className={`badge${(one('status') || '') === st.key ? ' badge-accent' : ''}`}>{st.label}</a>)}
        <a href={qs({ mine: one('mine') ? '' : '1' })} className={`badge${one('mine') ? ' badge-accent' : ''}`}>With me</a>
        <span className="spacer" />
        {rows.some((r) => r.kids) ? <a className="btn btn-sm btn-ghost" href={qs({ flat: flat ? '' : '1' })}>{flat ? 'Fold sets' : 'Show set contents'}</a> : null}
        <a className="btn btn-sm btn-ghost" href={qs({ view: view === 'grid' ? '' : 'grid' })}>{view === 'grid' ? 'Table' : 'Photos'}</a>
        <a className="btn btn-sm btn-ghost" href={`/inventory/export${qs({}).replace('/inventory', '')}`}>Export CSV</a>
      </div>

      {!items.length ? (
        <Empty title={all.length ? 'Nothing matches' : 'No gear yet'}>
          {all.length ? 'Try another filter.' : s.manage ? <>Add gear one by one, or <a href="/inventory/import">paste a list</a>.</> : 'An inventory manager adds gear here.'}
        </Empty>
      ) : (
        <form action={checkForm} className="stack">
          <input type="hidden" name="back" value={qs({})} />
          {view === 'grid' ? (
            <div className="inv-grid">
              {(flat ? items : rows.filter((r) => !r.depth).map((r) => r.i)).map((i) => (
                <label key={i.id} className="inv-card">
                  <input type="checkbox" name="item" value={i.id} aria-label={`Select ${i.name}`} />
                  <a href={`/inventory/${i.code}`} className="inv-card-img">
                    {photos.get(i.cover_path ?? '') ? <img src={photos.get(i.cover_path ?? '')} alt="" loading="lazy" /> : <span aria-hidden>{i.category_icon ?? '◇'}</span>}
                  </a>
                  <span className="inv-card-body">
                    <span className="row" style={{ justifyContent: 'space-between' }}><Code code={i.code} /><StatusBadge status={i.status} /></span>
                    <a href={`/inventory/${i.code}`}><strong>{i.name}</strong></a>
                    <small>{whereabouts(i)}{setNote(i)}</small>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table inv-table">
                <thead><tr>
                  <th style={{ width: 28 }}><CheckAll name="item" label="" /></th><th>Code</th><th>Item</th><th className="inv-hide-sm">Kit</th>
                  <th>Status</th><th className="inv-hide-sm">Where / next</th><th className="inv-hide-md">Production</th><th className="inv-hide-md">Condition</th>
                </tr></thead>
                <tbody>
                  {(flat ? items.map((i) => ({ i, depth: 0, anc: [] as string[], kids: 0 })) : rows).map(({ i, depth, anc, kids }) => (
                    <tr key={i.id} hidden={depth > 0} data-parent={depth ? anc[anc.length - 1] : undefined} data-anc={anc.join(' ') || undefined}
                      className={depth ? 'inv-sub' : undefined} style={depth ? { ['--depth' as string]: depth } : undefined}>
                      <td><input type="checkbox" name="item" value={i.id} aria-label={`Select ${i.name}`} /></td>
                      <td><a href={`/inventory/${i.code}`}><Code code={i.code} /></a></td>
                      <td>
                        <a href={`/inventory/${i.code}`} className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
                          <Thumb src={photos.get(i.cover_path ?? '')} name={i.name} size={34} />
                          <span style={{ minWidth: 0 }}><strong>{i.name}</strong><br /><small className="muted">{[i.brand, i.model].filter(Boolean).join(' ') || i.category_name}{kids || depth ? '' : setNote(i)}</small></span>
                        </a>
                        {kids ? <SetToggle id={i.id} count={kids} /> : null}
                      </td>
                      <td className="inv-hide-sm"><a href={`/inventory/kits/${String(i.kit_code).padStart(2, '0')}`}><span className="inv-kit-dot" style={{ background: i.kit_color ?? undefined }} />{i.kit_name}</a></td>
                      <td><StatusBadge status={i.status} />{chargeBadge(i, settings.stale_days)}</td>
                      <td className="inv-hide-sm small muted">{whereabouts(i)}</td>
                      <td className="inv-hide-md small">{i.project_title ?? <span className="faint">–</span>}</td>
                      <td className="inv-hide-md small">{CONDITION_LABEL[i.condition]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="inv-bulk">
            <span className="small muted">With the ticked gear:</span>
            <button className="btn btn-sm" name="action" value="out">Check out to me</button>
            <button className="btn btn-sm" name="action" value="in">Check in</button>
            <button className="btn btn-sm" formAction="/inventory/labels" formMethod="get">Print labels</button>
            <button className="btn btn-sm" formAction="/inventory/bookings/new" formMethod="get">Book</button>
            <button className="btn btn-sm" formAction={markCharged}>Mark charged</button>
            {s.manage ? (
              <span className="row" style={{ gap: 6 }}>
                <select className="input" name="project_id" aria-label="Production" style={{ width: 'auto' }}>
                  <option value="">No production</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
                <button className="btn btn-sm" formAction={assignProject}>Assign</button>
              </span>
            ) : null}
            {s.manage ? (
              <span className="row" style={{ gap: 6 }}>
                <select className="input" name="power" aria-label="Power" style={{ width: 'auto' }} defaultValue="battery">
                  {INV_POWER.map((p) => <option key={p} value={p}>{POWER_LABEL[p]}</option>)}
                </select>
                <button className="btn btn-sm" formAction={setPower}>Set power</button>
              </span>
            ) : null}
          </div>
        </form>
      )}
    </>
  );
}

/** " · set of 3" or " · in 01501" */
function setNote(i: { child_count: number | null; parent_code: string | null }) {
  return i.child_count ? ` · set of ${i.child_count}` : i.parent_code ? ` · in ${i.parent_code}` : '';
}

/**
 * Sets fold: each item is followed by what is inside it (depth first), and
 * contents start hidden under their set. An item whose set is not in the
 * list (a search hit, say) shows on its own.
 */
function nest(items: InvItemRow[]) {
  const ids = new Set(items.map((i) => i.id));
  const kids = new Map<string, InvItemRow[]>();
  for (const i of items) if (i.parent_id && ids.has(i.parent_id)) kids.set(i.parent_id, [...(kids.get(i.parent_id) ?? []), i]);
  const out: { i: InvItemRow; depth: number; anc: string[]; kids: number }[] = [];
  const walk = (i: InvItemRow, anc: string[]) => {
    const k = kids.get(i.id) ?? [];
    out.push({ i, depth: anc.length, anc, kids: k.length });
    if (anc.length < 6) for (const c of k) walk(c, [...anc, i.id]);
  };
  for (const i of items) if (!(i.parent_id && ids.has(i.parent_id))) walk(i, []);
  return out;
}

function chargeBadge(i: InvItemRow, staleDays: number) {
  const c = chargeState(i, staleDays);
  return c === 'stale' || c === 'never' ? <span className="badge badge-warn inv-charge-flag" title={CHARGE_LABEL[c]}>ϟ</span> : null;
}
