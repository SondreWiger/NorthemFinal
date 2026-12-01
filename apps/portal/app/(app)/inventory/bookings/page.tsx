import type { Metadata } from 'next';
import { Empty, Notice, PageHeader } from '@northem/ui/app';
import { BOOKING_LABEL, INV_TZ, range } from '@northem/core/inventory';
import { listBookings, namesById, projectsForPicker, requireGear } from '@/inventory/data';

export const metadata: Metadata = { title: 'Bookings' };

const DAY = 864e5;
/** Midnight today in the team's zone, as an instant. */
function startOfToday() {
  const now = new Date();
  const local = new Date(now.toLocaleString('en-US', { timeZone: INV_TZ }));
  return new Date(now.getTime() - (local.getHours() * 3600 + local.getMinutes() * 60 + local.getSeconds()) * 1000 - now.getMilliseconds());
}

export default async function Bookings(props: PageProps<'/inventory/bookings'>) {
  const s = await requireGear('/inventory/bookings');
  const sp = await props.searchParams;
  const project = typeof sp.project === 'string' ? sp.project : undefined;
  const days = sp.days === '30' ? 30 : sp.days === '7' ? 7 : 14;
  const t0 = startOfToday().getTime() + (Number(sp.shift ?? 0) || 0) * DAY;
  const t1 = t0 + days * DAY;
  const [bookings, done, projects] = await Promise.all([
    listBookings(s.org.id, { from: new Date(t0).toISOString(), project }),
    listBookings(s.org.id, { from: new Date(Date.now() - 60 * DAY).toISOString(), to: new Date().toISOString(), project, includeDone: true }),
    projectsForPicker(s.org.id),
  ]);
  const names = await namesById([...bookings, ...done].map((b) => b.booked_by));
  const ptitle = new Map(projects.map((p) => [p.id, p.title]));
  const inView = bookings.filter((b) => new Date(b.starts_at).getTime() < t1);
  const past = done.filter((b) => b.status === 'returned' || b.status === 'cancelled').reverse();
  const shift = Number(sp.shift ?? 0) || 0;
  const href = (patch: Record<string, string | number>) => {
    const u = new URLSearchParams({ ...(project ? { project } : {}), days: String(days), shift: String(shift) });
    for (const [k, v] of Object.entries(patch)) u.set(k, String(v));
    return `/inventory/bookings?${u}`;
  };

  return (
    <>
      <PageHeader title="Bookings" sub="Who has what, when. The same item can never be booked twice for the same time."
        actions={<a className="btn btn-primary" href="/inventory/bookings/new">Book gear</a>} />
      {typeof sp.msg === 'string' ? <Notice>{sp.msg}</Notice> : null}

      <div className="row" style={{ marginBottom: 12 }}>
        <a className="btn btn-sm" href={href({ shift: shift - Math.min(days, 7) })} aria-label="Earlier">←</a>
        <a className="btn btn-sm" href={href({ shift: 0 })}>Today</a>
        <a className="btn btn-sm" href={href({ shift: shift + Math.min(days, 7) })} aria-label="Later">→</a>
        {[7, 14, 30].map((d) => <a key={d} className={`badge${d === days ? ' badge-accent' : ''}`} href={href({ days: d })}>{d} days</a>)}
        <span className="spacer" />
        <form method="get" className="row" style={{ gap: 6 }}>
          <select name="project" className="input" defaultValue={project ?? ''} style={{ width: 'auto' }} aria-label="Production">
            <option value="">Every production</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <button className="btn btn-sm">Show</button>
        </form>
      </div>

      <section className="card inv-timeline" style={{ ['--days' as string]: days }}>
        <div className="inv-tl-head">
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(t0 + i * DAY + 12 * 3600e3);
            const wk = d.toLocaleDateString('en-GB', { timeZone: INV_TZ, weekday: 'narrow' });
            return <span key={i} className={wk === 'S' ? 'inv-tl-we' : ''}>{wk}<b>{d.toLocaleDateString('en-GB', { timeZone: INV_TZ, day: 'numeric' })}</b></span>;
          })}
        </div>
        {inView.length ? inView.map((b) => {
          const a = Math.max(0, (new Date(b.starts_at).getTime() - t0) / (t1 - t0));
          const z = Math.min(1, (new Date(b.ends_at).getTime() - t0) / (t1 - t0));
          return (
            <a key={b.id} href={`/inventory/bookings/${b.id}`} className={`inv-tl-row inv-tl-${b.status}`} title={`${b.title} · ${range(b.starts_at, b.ends_at)}`}>
              <span className="inv-tl-bar" style={{ left: `${a * 100}%`, width: `${Math.max(z - a, 0.01) * 100}%` }}>
                <strong>{b.title}</strong> <small>{b.items.length} item{b.items.length === 1 ? '' : 's'}</small>
              </span>
            </a>
          );
        }) : <p className="muted small" style={{ padding: '18px 4px', margin: 0 }}>Nothing booked in these days.</p>}
        <span className="inv-tl-now" style={{ left: `${((Date.now() - t0) / (t1 - t0)) * 100}%` }} aria-hidden />
      </section>

      <h2 style={{ fontSize: 16, margin: '24px 0 10px' }}>Coming up and out now</h2>
      {bookings.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Booking</th><th>When</th><th className="inv-hide-sm">Production</th><th>Items</th><th>Status</th></tr></thead>
          <tbody>{bookings.map((b) => {
            const late = b.status === 'out' && new Date(b.ends_at) < new Date();
            return (
              <tr key={b.id}>
                <td><a href={`/inventory/bookings/${b.id}`}><strong>{b.title}</strong></a><br /><small className="muted">{names.get(b.booked_by ?? '') ?? ''}</small></td>
                <td className="small">{range(b.starts_at, b.ends_at)}</td>
                <td className="inv-hide-sm small">{b.project_id ? ptitle.get(b.project_id) ?? '–' : '–'}</td>
                <td>{b.items.length}{b.items.some((i) => i.checked_out_at && !i.returned_at) ? <small className="muted"> ({b.items.filter((i) => i.checked_out_at && !i.returned_at).length} out)</small> : null}</td>
                <td><span className={`badge ${late ? 'badge-bad' : b.status === 'out' ? 'badge-accent' : b.status === 'hold' ? 'badge-warn' : 'badge-info'}`}>{late ? 'Overdue' : BOOKING_LABEL[b.status]}</span></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      ) : <Empty title="No bookings ahead"><a href="/inventory/bookings/new">Book gear</a> for a shoot.</Empty>}

      {past.length ? (
        <details style={{ marginTop: 20 }}>
          <summary>Finished in the last 60 days ({past.length})</summary>
          <ul className="list">{past.map((b) => (
            <li key={b.id}><a className="grow" href={`/inventory/bookings/${b.id}`}><strong>{b.title}</strong><small>{range(b.starts_at, b.ends_at)} · {b.items.length} items</small></a><span className="badge">{BOOKING_LABEL[b.status]}</span></li>
          ))}</ul>
        </details>
      ) : null}
    </>
  );
}
