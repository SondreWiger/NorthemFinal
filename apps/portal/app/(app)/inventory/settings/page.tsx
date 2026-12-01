import type { Metadata } from 'next';
import { ConfirmSubmit, Notice, PageHeader, Submit } from '@northem/ui/app';
import { gearBasics, requireGear } from '@/inventory/data';
import { GearMap } from '@/inventory/map';
import { LocateFields } from '@/inventory/client';
import { deletePlace, saveCategories, savePlace } from '../actions';

export const metadata: Metadata = { title: 'Gear settings' };

export default async function GearSettings(props: PageProps<'/inventory/settings'>) {
  const s = await requireGear('/inventory/settings');
  const sp = await props.searchParams;
  const { categories, places } = await gearBasics(s.org.id);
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
