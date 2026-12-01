import type { Metadata } from 'next';
import { Notice, PageHeader, Submit } from '@northem/ui/app';
import { CHARGE_BADGE, CHARGE_LABEL, POWER_LABEL, WEEKDAYS, chargeState, teamDate, teamToday, timeAgoShort, type InvItemRow } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { gearSettings, listItems, requireGear } from '@/inventory/data';
import { CheckAll } from '@/inventory/client';
import { Code } from '@/inventory/ui';
import { markCharged } from '../actions';

export const metadata: Metadata = { title: 'Charging' };

/**
 * The charging list: on charging day everything with a battery, the day
 * before a shoot what that booking needs, and always what has gone stale.
 * Built for a phone at the charging shelf: tick, tick, tick, Mark charged.
 */
export default async function Charging(props: PageProps<'/inventory/charging'>) {
  const s = await requireGear('/inventory/charging');
  const sp = await props.searchParams;
  const [settings, items] = await Promise.all([gearSettings(s.org.id), listItems(s.org.id, { powered: true, limit: 5000 })]);
  const active = items.filter((i) => ['in', 'out', 'repair'].includes(i.state));
  const { weekday } = teamToday();
  const tomorrow = teamToday(new Date(Date.now() + 864e5)).date;
  const isChargeDay = settings.charge_day === weekday;
  const st = (i: InvItemRow) => chargeState(i, settings.stale_days);

  // Bookings that start tomorrow, and the batteries on them.
  const db = await supabaseServer();
  const { data: bks } = await db.from('inv_bookings').select('id, title, starts_at').eq('org_id', s.org.id).in('status', ['hold', 'confirmed'])
    .gte('starts_at', new Date(Date.now() - 864e5).toISOString()).lte('starts_at', new Date(Date.now() + 3 * 864e5).toISOString());
  const shoots = ((bks as { id: string; title: string; starts_at: string }[]) ?? []).filter((b) => teamDate(b.starts_at) === tomorrow);
  const onShoot = new Map<string, string[]>();
  if (shoots.length) {
    const { data: bi } = await db.from('inv_booking_items').select('item_id, booking_id').in('booking_id', shoots.map((b) => b.id)).eq('active', true);
    for (const r of (bi as { item_id: string; booking_id: string }[]) ?? []) {
      onShoot.set(r.item_id, [...(onShoot.get(r.item_id) ?? []), shoots.find((b) => b.id === r.booking_id)!.title]);
    }
  }

  const shootTodo = active.filter((i) => onShoot.has(i.id));
  const todo = isChargeDay ? active : active.filter((i) => ['stale', 'never'].includes(st(i)));
  const doneToday = active.filter((i) => st(i) === 'today').length;
  const back = '/inventory/charging';
  const msg = typeof sp.msg === 'string' ? sp.msg : '';

  return (
    <>
      <PageHeader title="Charging"
        sub={settings.charge_day ? `Charging day is ${WEEKDAYS[settings.charge_day]}. A charge older than ${settings.stale_days} days gets a warning.` : `No weekly charging day is set. A charge older than ${settings.stale_days} days gets a warning.`}
        actions={s.manage ? <a className="btn btn-ghost btn-sm" href="/inventory/settings#charging">Charging settings</a> : null} />
      {msg ? <Notice kind={/first|need|none/i.test(msg) ? 'bad' : 'ok'}>{msg}</Notice> : null}

      <div className="inv-charge-sum">
        <div className={`inv-charge-big${isChargeDay ? ' is-day' : ''}`}>
          <strong>{isChargeDay ? 'Charging day' : shoots.length ? 'Shoot tomorrow' : 'Not charging day'}</strong>
          <span>{doneToday} of {active.length} charged today</span>
          <span className="inv-progress"><span style={{ width: `${active.length ? Math.round((doneToday / active.length) * 100) : 0}%` }} /></span>
        </div>
      </div>

      {!active.length ? (
        <Notice>Nothing is marked as a battery yet. Open an item and set Power to &quot;Battery&quot; or &quot;Battery powered&quot;, or tick several on the gear list.</Notice>
      ) : null}

      {shootTodo.length ? (
        <ChargeList title={`For tomorrow: ${shoots.map((b) => b.title).join(', ')}`} hint="Charge these today, the day before the shoot." items={shootTodo} st={st} back={back} extra={(i) => onShoot.get(i.id)?.join(', ')} />
      ) : null}
      {todo.length ? (
        <ChargeList title={isChargeDay ? 'Everything with a battery' : 'Needs a charge'} hint={isChargeDay ? 'Charge them all and mark them today.' : `Not charged in over ${settings.stale_days} days, or never logged.`} items={todo} st={st} back={back} />
      ) : active.length ? <Notice kind="ok">All batteries have a recent charge.</Notice> : null}
      {!isChargeDay && active.length ? (
        <details className="card" style={{ marginTop: 16 }}>
          <summary>All {active.length} with a battery</summary>
          <ChargeList bare title="" hint="" items={active} st={st} back={back} />
        </details>
      ) : null}
    </>
  );
}

function ChargeList({ title, hint, items, st, back, extra, bare }: {
  title: string; hint: string; items: InvItemRow[]; st: (i: InvItemRow) => ReturnType<typeof chargeState>; back: string; extra?: (i: InvItemRow) => string | undefined; bare?: boolean;
}) {
  const left = items.filter((i) => st(i) !== 'today');
  return (
    <form action={markCharged} className={bare ? 'stack' : 'card stack'} style={bare ? { marginTop: 10 } : { marginTop: 16 }}>
      <input type="hidden" name="back" value={back} />
      {title ? <div className="card-head"><h2>{title}</h2><span className="small muted">{left.length ? `${left.length} left` : 'All done'}</span></div> : null}
      {hint ? <p className="small muted" style={{ margin: 0 }}>{hint}</p> : null}
      <div className="inv-charge-head"><CheckAll name="item" label="Tick all not charged today" /></div>
      <ul className="inv-charge-list">
        {items.map((i) => {
          const c = st(i);
          return (
            <li key={i.id}>
              <label>
                <input type="checkbox" name="item" value={i.id} defaultChecked={false} disabled={c === 'today'} aria-label={`Charged ${i.name}`} />
                <Code code={i.code} />
                <span className="grow"><strong>{i.name}</strong>
                  <small>{POWER_LABEL[i.power]}{i.parent_code ? ` · in ${i.parent_code}` : ''}{i.state === 'out' ? ` · out${i.holder_name ? ` with ${i.holder_name}` : ''}` : ''}{extra?.(i) ? ` · ${extra(i)}` : ''}</small></span>
                <span className={`badge ${CHARGE_BADGE[c]}`}>{c === 'ok' || c === 'stale' ? timeAgoShort(i.charged_at!) : CHARGE_LABEL[c]}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="inv-charge-go"><Submit className="btn btn-primary wiz-big" pendingText="Saving…">Mark ticked as charged</Submit></div>
    </form>
  );
}
