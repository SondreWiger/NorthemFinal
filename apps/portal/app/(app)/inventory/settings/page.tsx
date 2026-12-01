import type { Metadata } from 'next';
import { ConfirmSubmit, Notice, PageHeader, Submit } from '@northem/ui/app';
import { gearBasics, gearSettings, requireGear } from '@/inventory/data';
import { WEEKDAYS } from '@northem/core/inventory';
import { GearMap } from '@/inventory/map';
import { LocateFields } from '@/inventory/client';
import { deletePlace, saveCategories, saveChargeSettings, savePlace } from '../actions';

export const metadata: Metadata = { title: 'Gear settings' };

export default async function GearSettings(props: PageProps<'/inventory/settings'>) {
  const s = await requireGear('/inventory/settings');
  const sp = await props.searchParams;
  const [{ categories, places }, settings] = await Promise.all([gearBasics(s.org.id), gearSettings(s.org.id)]);
  const byCode = new Map(categories.map((c) => [c.code, c]));
  return (
    <>
      <PageHeader title="Gear settings" sub="Categories are the middle digit of every code. Places name the spots gear is seen at." />
      {typeof sp.msg === 'string' ? <Notice kind={/need|only|click/i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}
      {!s.manage ? <Notice kind="bad">Only people with the &quot;Manage gear inventory&quot; permission can change these.</Notice> : null}
      <div className="grid-2">
        <form action={saveCategories} className="card stack">
          <h2>Categories</h2>
          <p className="small muted" style={{ margin: 0 }}>Renaming is safe. Every code keeps its digit, so labels stay right.</p>
          {Array.from({ length: 10 }, (_, code) => (
            <div key={code} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <span className="inv-code"><i>{code}</i></span>
              <input className="input" name={`icon-${code}`} defaultValue={byCode.get(code)?.icon ?? ''} maxLength={4} style={{ width: 52, textAlign: 'center' }} aria-label={`Icon for ${code}`} />
              <input className="input" name={`name-${code}`} defaultValue={byCode.get(code)?.name ?? ''} maxLength={40} aria-label={`Name for ${code}`} />
            </div>
          ))}
          <div><Submit>Save categories</Submit></div>
        </form>
        <div className="stack">
          <form action={saveChargeSettings} className="card stack" id="charging">
            <h2>Charging</h2>
            <p className="small muted" style={{ margin: 0 }}>Batteries must be marked charged on charging day, and the day before a booking starts. Reminders go out by mail in the morning, and again in the afternoon if some are still not marked.</p>
            <div className="field"><label htmlFor="charge_day">Charging day</label>
              <select id="charge_day" name="charge_day" defaultValue={settings.charge_day}>
                <option value={0}>No weekly charging day</option>
                {WEEKDAYS.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
              </select></div>
            <div className="field"><label htmlFor="stale_days">Warn when a charge is older than (days)</label>
              <input id="stale_days" name="stale_days" type="number" min={1} max={365} defaultValue={settings.stale_days} /></div>
            <label className="check"><input type="checkbox" name="remind_before_booking" defaultChecked={settings.remind_before_booking} /> Remind the day before a booking starts</label>
            <div className="field"><label htmlFor="remind_emails">Send reminders to</label>
              <input id="remind_emails" name="remind_emails" defaultValue={settings.remind_emails.join(', ')} placeholder="Everyone who manages gear" />
              <small>Comma-separated addresses. Leave empty to mail everyone with the &quot;Manage gear inventory&quot; permission.</small></div>
            <div><Submit>Save charging</Submit></div>
          </form>
          <form action={savePlace} className="card stack">
            <h2>Add a place</h2>
            <GearMap pins={[]} places={places.map((p) => ({ lat: p.lat, lng: p.lng, radius: p.radius_m, name: p.name }))} pick height={260} />
            <div className="form-grid">
              <div className="field"><label>Name</label><input name="name" required placeholder="Studio, Storage unit, Rental house" /></div>
              <div className="field"><label>Radius (m)</label><input name="radius_m" type="number" min={10} max={20000} defaultValue={150} /></div>
              <div className="field wide"><label>Address</label><input name="address" /></div>
            </div>
            <label className="check"><input type="checkbox" name="is_base" /> Gear lives here when it is in</label>
            <LocateFields label="Or use where I am" />
            <div><Submit>Add place</Submit></div>
          </form>
          <section className="card">
            <h2>Places</h2>
            {places.length ? (
              <ul className="list">{places.map((p) => (
                <li key={p.id}>
                  <span className="grow"><strong>{p.name}{p.is_base ? ' · base' : ''}</strong><small>{p.address ?? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`} · {p.radius_m} m</small></span>
                  {s.manage ? <form action={deletePlace}><input type="hidden" name="id" value={p.id} /><ConfirmSubmit>Remove</ConfirmSubmit></form> : null}
                </li>
              ))}</ul>
            ) : <p className="muted small" style={{ margin: 0 }}>No places yet. Add the studio and the storage first.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
