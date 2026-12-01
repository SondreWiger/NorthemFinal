import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ConfirmSubmit, Notice, PageHeader, Submit } from '@northem/ui/app';
import { BOOKING_LABEL, CONDITION_LABEL, INV_CONDITIONS, range, when, type InvBooking, type InvItemRow } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { namesById, photoUrls, projectsForPicker, requireGear, teamForPicker } from '@/inventory/data';
import { CheckAll, DateTimeField, LocateFields, PrintButton } from '@/inventory/client';
import { Code, StatusBadge, Thumb } from '@/inventory/ui';
import { addToBooking, checkForm, deleteBooking, removeFromBooking, updateBooking } from '../../actions';

export const metadata: Metadata = { title: 'Booking' };

type Line = { item_id: string; active: boolean; checked_out_at: string | null; returned_at: string | null };

export default async function Booking(props: PageProps<'/inventory/bookings/[id]'>) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const s = await requireGear(`/inventory/bookings/${id}`);
  const db = await supabaseServer();
  const { data } = await db.from('inv_bookings').select('*, items:inv_booking_items(item_id, active, checked_out_at, returned_at)').eq('id', id).eq('org_id', s.org.id).maybeSingle();
  const b = data as (InvBooking & { items: Line[] }) | null;
  if (!b) notFound();
  const ids = b.items.map((i) => i.item_id);
  const [{ data: rows }, projects, team, names] = await Promise.all([
    ids.length ? db.from('inv_items_v').select('*').in('id', ids).order('code') : Promise.resolve({ data: [] }),
    projectsForPicker(s.org.id), teamForPicker(s.org.id), namesById([b.booked_by, b.contact_id]),
  ]);
  const items = (rows as InvItemRow[]) ?? [];
  const photos = await photoUrls(items.map((i) => i.cover_path));
  const line = new Map(b.items.map((l) => [l.item_id, l]));
  const mine = b.booked_by === s.userId || s.manage;
  const back = `/inventory/bookings/${id}`;
  const outHere = items.filter((i) => i.state === 'out' && i.booking_id === b.id);
  const toGo = items.filter((i) => !line.get(i.id)?.checked_out_at && i.state !== 'out');
  const project = projects.find((p) => p.id === b.project_id);
  const late = b.status === 'out' && new Date(b.ends_at) < new Date();
  const closed = b.status === 'returned' || b.status === 'cancelled';

  return (
    <>
      <PageHeader crumbs={[{ href: '/inventory/bookings', label: 'Bookings' }]} title={b.title}
        sub={<>{range(b.starts_at, b.ends_at)}{project ? <> · <a href={`/projects/${project.id}`}>{project.title}</a></> : null} · booked by {names.get(b.booked_by ?? '') ?? 'someone'}{b.contact_id && b.contact_id !== b.booked_by ? `, picked up by ${names.get(b.contact_id) ?? 'someone'}` : ''}</>}
        actions={<><span className={`badge ${late ? 'badge-bad' : b.status === 'out' ? 'badge-accent' : 'badge-info'}`}>{late ? 'Overdue' : BOOKING_LABEL[b.status]}</span><PrintButton className="btn">Packing list</PrintButton></>} />
      {typeof sp.msg === 'string' ? <Notice kind={/could not|only|need|already|not /i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}
      {b.notes ? <p className="notice" style={{ marginTop: 0 }}>{b.notes}</p> : null}

      <div className="inv-item">
        <form action={checkForm} className="stack">
          <input type="hidden" name="back" value={back} /><input type="hidden" name="booking_id" value={b.id} /><input type="hidden" name="id" value={b.id} />
          <section className="card inv-packing">
            <div className="card-head"><h2>{items.length} item{items.length === 1 ? '' : 's'}</h2><CheckAll name="item" label="Tick all" /></div>
            <ul className="list">
              {items.map((i) => {
                const l = line.get(i.id);
                return (
                  <li key={i.id}>
                    <input type="checkbox" name="item" value={i.id} aria-label={`Select ${i.name}`} />
                    <span className="inv-print-box" aria-hidden />
                    <Thumb src={photos.get(i.cover_path ?? '')} name={i.name} size={36} />
                    <a className="grow" href={`/inventory/${i.code}`}><strong>{i.name}</strong>
                      <small>{l?.returned_at ? `Back ${when(l.returned_at)}` : l?.checked_out_at ? `Out since ${when(l.checked_out_at)}${i.holder_name ? ` · ${i.holder_name}` : ''}` : i.state !== 'in' ? `Now ${i.status}` : 'Not picked up'}</small></a>
                    <Code code={i.code} />
                    {mine && !l?.checked_out_at ? (
                      <button className="btn btn-sm btn-ghost inv-no-print" formAction={removeFromBooking} name="item_id" value={i.id} aria-label={`Remove ${i.name}`}>✕</button>
                    ) : <StatusBadge status={i.status} />}
                  </li>
                );
              })}
            </ul>
          </section>
          {!closed && items.length ? (
            <section className="card stack inv-no-print" style={{ gap: 10 }}>
              <h2>Pick up or return</h2>
              <div className="form-grid">
                <div className="field"><label>Who takes it</label>
                  <select name="holder_id" defaultValue={b.contact_id ?? s.userId}>{team.map((m) => <option key={m.id} value={m.id}>{m.id === s.userId ? `Me (${m.name})` : m.name}</option>)}</select></div>
                <div className="field"><label>Condition on return</label>
                  <select name="condition" defaultValue=""><option value="">Unchanged</option>{INV_CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}</select></div>
              </div>
              <LocateFields />
              <div className="row">
                <button className="btn btn-primary" name="action" value="out">Check out ticked{toGo.length ? ` (${toGo.length} waiting)` : ''}</button>
                <button className="btn" name="action" value="in">Check in ticked{outHere.length ? ` (${outHere.length} out)` : ''}</button>
                <a className="btn btn-ghost" href={`/inventory/scan?mode=out&booking=${b.id}`}>Scan instead</a>
              </div>
            </section>
          ) : null}
        </form>

        <div className="stack inv-no-print">
          {mine && !closed ? (
            <section className="card">
              <h2>Add gear</h2>
              <form action={addToBooking} className="stack" style={{ gap: 8 }}>
                <input type="hidden" name="id" value={b.id} />
                <div className="field"><label>Codes</label><textarea name="codes" placeholder="01210 01201 04103" style={{ minHeight: 60 }} />
                  <small>Type or scan codes, separated by spaces. Kit labels (K01) add the whole kit.</small></div>
                <Submit className="btn btn-sm" pendingText="Adding…">Add</Submit>
              </form>
              <a className="small" href={`/inventory/bookings/new?start=${encodeURIComponent(b.starts_at)}&end=${encodeURIComponent(b.ends_at)}`}>Or browse what is free for these dates</a>
            </section>
          ) : null}
          {mine ? (
            <section className="card">
              <h2>Change</h2>
              <form action={updateBooking} className="stack" style={{ gap: 10 }}>
                <input type="hidden" name="id" value={b.id} />
                <div className="field"><label>Title</label><input name="title" defaultValue={b.title} /></div>
                <DateTimeField name="starts_at" label="From" defaultValue={b.starts_at} />
                <DateTimeField name="ends_at" label="Until" defaultValue={b.ends_at} hint="Gear booked elsewhere in the new time stops the change." />
                <div className="field"><label>Production</label>
                  <select name="project_id" defaultValue={b.project_id ?? ''}><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
                <div className="field"><label>Who picks it up</label>
                  <select name="contact_id" defaultValue={b.contact_id ?? ''}><option value="">–</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
                <div className="field"><label>Notes</label><textarea name="notes" defaultValue={b.notes ?? ''} /></div>
                {b.status === 'hold' || b.status === 'confirmed' ? (
                  <div className="field"><label>Status</label>
                    <select name="status" defaultValue={b.status}><option value="hold">On hold</option><option value="confirmed">Confirmed</option></select></div>
                ) : null}
                <Submit className="btn btn-sm">Save</Submit>
              </form>
              <div className="row" style={{ marginTop: 12 }}>
                {!closed && !outHere.length ? (
                  <form action={updateBooking}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="cancelled" /><ConfirmSubmit className="btn btn-sm" confirm="Cancel the booking?">Cancel booking</ConfirmSubmit></form>
                ) : null}
                {!outHere.length ? (
                  <form action={deleteBooking}><input type="hidden" name="id" value={b.id} /><ConfirmSubmit confirm="Delete for good?">Delete</ConfirmSubmit></form>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
