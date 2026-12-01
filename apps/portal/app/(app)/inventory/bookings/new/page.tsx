import type { Metadata } from 'next';
import { Notice, PageHeader, Submit } from '@northem/ui/app';
import { INV_TZ, pad2, range } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { gearBasics, listItems, projectsForPicker, requireGear, teamForPicker } from '@/inventory/data';
import { CheckAll, DateTimeField } from '@/inventory/client';
import { Code, StatusBadge } from '@/inventory/ui';
import { createBooking } from '../../actions';

export const metadata: Metadata = { title: 'Book gear' };

/** An hour on a day counted from today, in the team's zone, as an instant. */
function at(daysAhead: number, hour: number) {
  const day = new Date(Date.now() + daysAhead * 864e5).toLocaleDateString('en-CA', { timeZone: INV_TZ });
  const guess = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
  const shown = new Date(guess.toLocaleString('en-US', { timeZone: INV_TZ }));
  const asUtc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (shown.getTime() - asUtc.getTime())).toISOString();
}
/** Tomorrow 08:00 to 20:00, a common shoot day. */
const defaults = () => ({ a: at(1, 8), b: at(1, 20) });

export default async function NewBooking(props: PageProps<'/inventory/bookings/new'>) {
  const s = await requireGear('/inventory/bookings/new');
  const sp = await props.searchParams;
  const list = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[]) : typeof sp[k] === 'string' ? [sp[k] as string] : []);
  const d = defaults();
  const start = list('start')[0] || d.a, end = list('end')[0] || d.b;
  const picked = new Set(list('item'));
  const pickedKits = new Set(list('kit').map(Number));
  const [{ kits }, items, projects, team] = await Promise.all([gearBasics(s.org.id), listItems(s.org.id), projectsForPicker(s.org.id), teamForPicker(s.org.id)]);
  const usable = items.filter((i) => i.state !== 'lost' && i.state !== 'retired');
  const db = await supabaseServer();
  const { data: clash } = await db.rpc('inv_conflicts', { p_items: usable.map((i) => i.id), p_start: start, p_end: end });
  const taken = new Map(((clash as { item_id: string; booking_title: string; starts_at: string; ends_at: string }[]) ?? []).map((c) => [c.item_id, c]));
  const grouped = kits.map((k) => ({ k, items: usable.filter((i) => i.kit_code === k.code) })).filter((g) => g.items.length);
  const msg = typeof sp.msg === 'string' ? sp.msg : '';

  return (
    <>
      <PageHeader crumbs={[{ href: '/inventory/bookings', label: 'Bookings' }]} title="Book gear" sub="Pick the dates first to see what is free." />
      {msg ? <Notice kind="bad">{msg}</Notice> : null}

      <form method="get" className="card row inv-dates" style={{ alignItems: 'flex-end', marginBottom: 16 }}>
        <DateTimeField name="start" label="From" defaultValue={start} required />
        <DateTimeField name="end" label="Until" defaultValue={end} required />
        {[...picked].map((i) => <input key={i} type="hidden" name="item" value={i} />)}
        {[...pickedKits].map((k) => <input key={k} type="hidden" name="kit" value={k} />)}
        <button className="btn">Check what is free</button>
        <small className="muted">{range(start, end)}</small>
      </form>

      <form action={createBooking} className="stack">
        <input type="hidden" name="starts_at" value={start} /><input type="hidden" name="ends_at" value={end} />
        <section className="card form-grid">
          <div className="field"><label>What for</label><input name="title" required maxLength={160} placeholder="White Silence, day 1–3" /></div>
          <div className="field"><label>Production</label>
            <select name="project_id" defaultValue={list('project')[0] ?? ''}><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
          <div className="field"><label>Who picks it up</label>
            <select name="contact_id" defaultValue={s.userId}>{team.map((m) => <option key={m.id} value={m.id}>{m.id === s.userId ? `Me (${m.name})` : m.name}</option>)}</select></div>
          <div className="field"><label>Notes</label><input name="notes" placeholder="Pickup at the studio 07:30" /></div>
          <label className="check"><input type="checkbox" name="hold" /> Pencil it in (on hold, not confirmed yet)</label>
          <label className="check"><input type="checkbox" name="skip_conflicts" /> Book what is free and skip the rest</label>
        </section>

        {grouped.map(({ k, items: inKit }) => {
          const free = inKit.filter((i) => !taken.has(i.id)).length;
          return (
            <section key={k.id} className="card">
              <div className="card-head">
                <h2><span className="inv-kit-no" style={{ ['--kit' as string]: k.color ?? 'var(--line-2)' }}>{pad2(k.code)}</span> {k.name}</h2>
                <span className="row" style={{ gap: 10 }}>
                  <small className="muted">{free} of {inKit.length} free</small>
                  {k.code !== 0 ? <label className="check small"><input type="checkbox" name="kit" value={k.code} defaultChecked={pickedKits.has(k.code)} /> Whole kit</label> : null}
                  <CheckAll name="item" label="Tick free" />
                </span>
              </div>
              <ul className="list inv-pick">
                {inKit.map((i) => {
                  const t = taken.get(i.id);
                  return (
                    <li key={i.id} className={t ? 'is-taken' : ''}>
                      <input type="checkbox" name="item" value={i.id} id={`i-${i.id}`} disabled={Boolean(t)} defaultChecked={!t && picked.has(i.id)} />
                      <label htmlFor={`i-${i.id}`} className="grow"><strong>{i.name}</strong>
                        <small>{t ? `Booked: ${t.booking_title} (${range(t.starts_at, t.ends_at)})` : i.state === 'repair' ? 'In repair now' : [i.brand, i.model].filter(Boolean).join(' ')}</small></label>
                      <Code code={i.code} />{i.state !== 'in' ? <StatusBadge status={i.status} /> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <div className="inv-bulk"><Submit pendingText="Booking…">Book it</Submit></div>
      </form>
    </>
  );
}
