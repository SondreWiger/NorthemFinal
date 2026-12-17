import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ConfirmSubmit, Notice, PageHeader, Submit } from '@northem/ui/app';
import { env } from '@northem/core/env';
import {
  BOOKING_LABEL, CHARGE_BADGE, CHARGE_LABEL, INV_POWER, POWER_LABEL, chargeState, timeAgoShort, CONDITION_LABEL, INV_CONDITIONS, LOG_GLYPH, LOG_LABEL, describeCode, labelPayload, nok, range, when,
} from '@northem/core/inventory';
import { timeAgo } from '@northem/core/format';
import { gearBasics, itemByCode, itemDetail, listBookings, namesById, photoUrls, projectsForPicker, requireGear, teamForPicker } from '@/inventory/data';
import { Qr } from '@/inventory/qr';
import { GearMap } from '@/inventory/map';
import { CopyButton, LocateFields, PhotoInput } from '@/inventory/client';
import { Code, StatusBadge, whereabouts } from '@/inventory/ui';
import { markCharged, setPower, addPhotos, addToSet, checkForm, deleteItem, deletePhoto, pinLocation, removeFromSet, report, setCover, setItemState, updateItem } from '../actions';
import { gearSettings, listItems } from '@/inventory/data';

export async function generateMetadata(props: PageProps<'/inventory/[code]'>): Promise<Metadata> {
  const { code } = await props.params;
  return { title: `Gear ${code}` };
}

export default async function Item(props: PageProps<'/inventory/[code]'>) {
  const { code } = await props.params;
  const sp = await props.searchParams;
  const s = await requireGear(`/inventory/${code}`);
  if (!/^\d{5}$/.test(code)) notFound();
  const item = await itemByCode(s.org.id, code);
  if (!item) notFound();
  const [d, basics, team, projects, openBookings, contents, settings] = await Promise.all([
    itemDetail(item), gearBasics(s.org.id), teamForPicker(s.org.id), projectsForPicker(s.org.id),
    listBookings(s.org.id, { from: new Date().toISOString(), to: new Date(Date.now() + 2 * 864e5).toISOString() }),
    item.child_count ? listItems(s.org.id, { parent: item.id, status: 'all' }) : Promise.resolve([]),
    gearSettings(s.org.id),
  ]);
  const charge = chargeState(item, settings.stale_days);
  const poweredInside = contents.filter((c) => c.power !== 'none').length;
  const [urls, names] = await Promise.all([
    photoUrls(d.images.map((i) => i.storage_path)),
    namesById([...d.log.map((l) => l.actor_id), ...d.bookings.map((b) => b.booked_by), ...d.images.map((i) => i.uploaded_by)]),
  ]);
  const msg = typeof sp.msg === 'string' ? sp.msg : '';
  const editing = sp.edit === '1' && s.manage;
  const cover = item.cover_path ? urls.get(item.cover_path) : d.images[0] ? urls.get(d.images[0].storage_path) : undefined;
  const back = `/inventory/${code}`;
  const link = `${env.portalUrl.replace(/\/$/, '')}/i/${code}`;
  const upcoming = d.bookings.filter((b) => new Date(b.ends_at) > new Date() && b.status !== 'cancelled' && b.status !== 'returned');
  const past = d.bookings.filter((b) => !upcoming.includes(b));
  const pins = d.sightings.map((x, i) => ({
    lat: x.lat, lng: x.lng, label: x.label ?? (i === 0 ? 'Last seen here' : 'Seen here'),
    sub: `${when(x.at)} · ${x.source}${x.user_id && names.get(x.user_id) ? ` · ${names.get(x.user_id)}` : ''}`, code: i === 0 ? code : undefined,
  }));

  return (
    <>
      <PageHeader
        crumbs={[{ href: '/inventory', label: 'Gear' }, { href: `/inventory/kits/${code.slice(0, 2)}`, label: `Kit ${code.slice(0, 2)} ${item.kit_name}` }]}
        title={<span className="row" style={{ gap: 12 }}><Code code={code} big /> {item.name}</span>}
        sub={<>{describeCode(code, item.kit_name, item.category_name)}{item.brand || item.model ? ` · ${[item.brand, item.model].filter(Boolean).join(' ')}` : ''}</>}
        actions={<>
          <a className="btn" href={`/inventory/labels?codes=${code}`}>Print label</a>
          <a className="btn" href={`/inventory/bookings/new?item=${item.id}`}>Book</a>
          {s.manage ? <a className="btn" href={editing ? back : `${back}?edit=1`}>{editing ? 'Done' : 'Edit'}</a> : null}
        </>} />
      {msg ? <Notice kind={/could not|need|only|fail|taken|not |first/i.test(msg) ? 'bad' : 'ok'}>{msg}</Notice> : null}

      <div className="inv-item">
        <div className="stack">
          <section className="card inv-photos">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <a href={cover} target="_blank" rel="noreferrer" className="inv-cover"><img src={cover} alt={item.name} /></a>
            ) : <div className="inv-cover inv-cover-empty"><span>{item.category_icon ?? '◇'}</span><small>No photos yet</small></div>}
            {d.images.length > 1 || (d.images.length && !item.cover_path) ? (
              <div className="inv-thumbs">
                {d.images.map((im) => (
                  <figure key={im.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <a href={urls.get(im.storage_path)} target="_blank" rel="noreferrer"><img src={urls.get(im.storage_path)} alt={im.caption ?? `Photo of ${item.name}`} loading="lazy" /></a>
                    <figcaption>
                      {im.caption ? <span>{im.caption}</span> : null}
                      <span className="row" style={{ gap: 4 }}>
                        {s.manage && im.storage_path !== item.cover_path ? (
                          <form action={setCover}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} /><input type="hidden" name="path" value={im.storage_path} /><button className="btn btn-sm btn-ghost">Cover</button></form>
                        ) : null}
                        {s.manage || im.uploaded_by === s.userId ? (
                          <form action={deletePhoto}><input type="hidden" name="photo_id" value={im.id} /><input type="hidden" name="code" value={code} /><ConfirmSubmit className="btn btn-sm btn-ghost btn-danger" confirm="Remove?" label="Remove photo">✕</ConfirmSubmit></form>
                        ) : null}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : null}
            <form action={addPhotos} className="row" style={{ gap: 8 }}>
              <input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} />
              <PhotoInput name="photos" multiple capture="environment" className="input" style={{ flex: 1, minWidth: 0 }} />
              <input type="text" name="caption" placeholder="Caption (optional)" className="input" style={{ flex: 1, minWidth: 120 }} />
              <Submit className="btn btn-sm" pendingText="Uploading…">Add photos</Submit>
            </form>
          </section>

          {editing ? (
            <section className="card">
              <h2>Edit</h2>
              <form action={updateItem} className="form-grid">
                <input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} />
                <div className="field wide"><label>Name</label><input name="name" defaultValue={item.name} required maxLength={200} /></div>
                <div className="field"><label>Kit</label>
                  <select name="kit_code" defaultValue={item.kit_code}>{basics.kits.map((k) => <option key={k.id} value={k.code}>{String(k.code).padStart(2, '0')} {k.name}</option>)}</select></div>
                <div className="field"><label>Category</label>
                  <select name="category_code" defaultValue={item.category_code}>{basics.categories.map((c) => <option key={c.code} value={c.code}>{c.code} {c.name}</option>)}</select></div>
                <div className="field"><label>Item number</label><input name="item_no" type="number" min={0} max={99} defaultValue={item.item_no} />
                  <small>Changing kit, category or number gives it a new code and label.</small></div>
                <div className="field"><label>Power</label>
                  <select name="power" defaultValue={item.power}>{INV_POWER.map((p) => <option key={p} value={p}>{POWER_LABEL[p]}</option>)}</select></div>
                <div className="field"><label>Condition</label>
                  <select name="condition" defaultValue={item.condition}>{INV_CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}</select></div>
                <div className="field"><label>Brand</label><input name="brand" defaultValue={item.brand ?? ''} /></div>
                <div className="field"><label>Model</label><input name="model" defaultValue={item.model ?? ''} /></div>
                <div className="field"><label>Serial number</label><input name="serial" defaultValue={item.serial ?? ''} /></div>
                <div className="field"><label>Value (NOK)</label><input name="value_nok" type="number" min={0} step="1" defaultValue={item.value_nok ?? ''} /></div>
                <div className="field"><label>Bought</label><input name="purchased_at" type="date" defaultValue={item.purchased_at ?? ''} /></div>
                <div className="field"><label>Warranty until</label><input name="warranty_until" type="date" defaultValue={item.warranty_until ?? ''} /></div>
                <div className="field"><label>Production</label>
                  <select name="project_id" defaultValue={item.project_id ?? ''}><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
                <div className="field"><label>Tags</label><input name="tags" defaultValue={item.tags.join(', ')} placeholder="v-mount, 4k, rental" /></div>
                <div className="field wide"><label>Notes</label><textarea name="description" defaultValue={item.description ?? ''} /></div>
                <div className="wide row"><Submit>Save</Submit><a className="btn btn-ghost" href={back}>Cancel</a></div>
              </form>
              <div className="divider" style={{ margin: '18px 0' }}>Status</div>
              <div className="row">
                {item.state !== 'retired' ? (
                  <form action={setItemState}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} /><input type="hidden" name="state" value="retired" /><ConfirmSubmit className="btn btn-sm" confirm="Retire it?">Retire</ConfirmSubmit></form>
                ) : (
                  <form action={setItemState}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} /><input type="hidden" name="state" value="in" /><button className="btn btn-sm">Bring back into use</button></form>
                )}
                {item.state === 'in' ? (
                  <form action={setItemState}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} /><input type="hidden" name="state" value="repair" /><button className="btn btn-sm">Send to repair</button></form>
                ) : null}
                <form action={deleteItem}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} /><ConfirmSubmit confirm="Delete for good? The log goes too.">Delete</ConfirmSubmit></form>
              </div>
            </section>
          ) : (
            <section className="card">
              <h2>Details</h2>
              <dl className="inv-dl">
                <dt>Category</dt><dd>{item.category_icon} {item.category_name}</dd>
                <dt>Kit</dt><dd><a href={`/inventory/kits/${code.slice(0, 2)}`}>{code.slice(0, 2)} {item.kit_name}</a></dd>
                {item.brand || item.model ? <><dt>Make</dt><dd>{[item.brand, item.model].filter(Boolean).join(' ')}</dd></> : null}
                {item.serial ? <><dt>Serial</dt><dd className="mono">{item.serial}</dd></> : null}
                <dt>Condition</dt><dd>{CONDITION_LABEL[item.condition]}</dd>
                <dt>Production</dt><dd>{item.project_id ? <a href={`/projects/${item.project_id}`}>{item.project_title ?? 'A production'}</a> : <span className="faint">Not assigned</span>}</dd>
                {item.value_nok != null ? <><dt>Value</dt><dd>{nok(item.value_nok)}</dd></> : null}
                {item.purchased_at ? <><dt>Bought</dt><dd>{when(item.purchased_at, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></> : null}
                {item.warranty_until ? <><dt>Warranty</dt><dd>until {when(item.warranty_until, { day: 'numeric', month: 'short', year: 'numeric' })}{new Date(item.warranty_until) < new Date() ? ' (expired)' : ''}</dd></> : null}
                {item.tags.length ? <><dt>Tags</dt><dd className="row" style={{ gap: 4 }}>{item.tags.map((t) => <a key={t} className="badge" href={`/inventory?q=${encodeURIComponent(t)}`}>{t}</a>)}</dd></> : null}
              </dl>
              {item.description ? <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{item.description}</p> : null}
            </section>
          )}

          <section className="card">
            <div className="card-head"><h2>Where it has been</h2>{item.last_seen_at ? <small className="muted">Last seen {timeAgo(item.last_seen_at)}{item.last_place ? ` at ${item.last_place}` : ''}</small> : null}</div>
            <form action={pinLocation} className="stack" style={{ gap: 8 }}>
              <GearMap pins={pins} places={basics.places.map((p) => ({ lat: p.lat, lng: p.lng, radius: p.radius_m, name: p.name }))} trail pick height={300} />
              <input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} />
              <div className="row" style={{ gap: 8 }}>
                <input name="label" className="input" placeholder="What is this place? (optional)" style={{ flex: 1, minWidth: 160 }} />
                <LocateFields label="Use where I am" />
                <Submit className="btn btn-sm" pendingText="Pinning…">Pin location</Submit>
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Log</h2>
            <ol className="inv-log">
              {d.log.map((l) => (
                <li key={l.id} className={`inv-log-${l.kind}`}>
                  <span className="inv-log-glyph" aria-hidden>{LOG_GLYPH[l.kind] ?? '·'}</span>
                  <div>
                    <strong>{LOG_LABEL[l.kind] ?? l.kind}</strong>{l.message ? <> · {l.message}</> : null}
                    {typeof l.data?.note === 'string' ? <div className="small">“{l.data.note}”</div> : null}
                    <div className="small faint">{when(l.at)}{l.actor_id ? ` · ${names.get(l.actor_id) ?? 'Someone'}` : ''}{l.booking_id ? <> · <a href={`/inventory/bookings/${l.booking_id}`}>booking</a></> : null}</div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="stack">
          <section className="card inv-status">
            <div className="card-head"><h2>Status</h2><StatusBadge status={item.status} /></div>
            <p className="muted" style={{ marginTop: 0 }}>{whereabouts(item)}</p>
            {item.state === 'out' ? (
              <form action={checkForm} className="stack" style={{ gap: 10 }}>
                <input type="hidden" name="item" value={item.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="action" value="in" />
                <div className="field"><label>Condition on return</label>
                  <select name="condition" defaultValue=""><option value="">Same as before ({CONDITION_LABEL[item.condition]})</option>{INV_CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}</select></div>
                <div className="field"><label>Note</label><input name="note" placeholder="Anything to know?" /></div>
                <LocateFields />
                <Submit pendingText="Checking in…">Check in</Submit>
              </form>
            ) : null}
            {item.state === 'in' || item.state === 'out' ? (
              <details open={item.state === 'in'} className="inv-out-form">
                <summary className="small">{item.state === 'out' ? 'Hand it to someone else' : 'Check out'}</summary>
                <form action={checkForm} className="stack" style={{ gap: 10, marginTop: 10 }}>
                  <input type="hidden" name="item" value={item.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="action" value="out" />
                  <div className="field"><label>Who takes it</label>
                    <select name="holder_id" defaultValue={s.userId}>{team.map((m) => <option key={m.id} value={m.id}>{m.id === s.userId ? `Me (${m.name})` : m.name}</option>)}</select></div>
                  <div className="field"><label>Outside the team?</label><input name="holder_note" placeholder="Rental house, client, freelancer…" /></div>
                  <div className="field"><label>Booking</label>
                    <select name="booking_id" defaultValue={item.current_booking_id ?? ''}>
                      <option value="">{item.current_booking_id ? 'Its current booking' : 'No booking'}</option>
                      {openBookings.map((b) => <option key={b.id} value={b.id}>{b.title} · {range(b.starts_at, b.ends_at)}</option>)}
                    </select></div>
                  <LocateFields />
                  <Submit pendingText="Checking out…">{item.state === 'out' ? 'Hand over' : 'Check out'}</Submit>
                </form>
              </details>
            ) : null}
            <details className="inv-out-form">
              <summary className="small">Report something</summary>
              <form action={report} className="stack" style={{ gap: 10, marginTop: 10 }}>
                <input type="hidden" name="id" value={item.id} /><input type="hidden" name="code" value={code} />
                <div className="field"><label>What happened</label>
                  <select name="kind" defaultValue="note">
                    <option value="note">A note for the log</option>
                    <option value="damage">It is damaged</option>
                    {item.state === 'repair' || item.condition === 'damaged' || item.condition === 'broken' ? <option value="repaired">It is repaired</option> : null}
                    {item.state !== 'lost' ? <option value="lost">It is lost</option> : <option value="found">It is found</option>}
                  </select></div>
                <div className="field"><label>Condition now</label>
                  <select name="condition" defaultValue=""><option value="">Unchanged</option>{INV_CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}</select>
                  <small>Broken gear goes to repair.</small></div>
                <div className="field"><label>Details</label><textarea name="note" placeholder="What, where, when" /></div>
                <div className="field"><label>Photos</label><PhotoInput name="photos" multiple capture="environment" /></div>
                <Submit className="btn" pendingText="Logging…">Log it</Submit>
              </form>
            </details>
          </section>

          {item.power !== 'none' || poweredInside ? (
            <section className={`card inv-power${charge === 'stale' || charge === 'never' ? ' inv-power-warn' : ''}`}>
              <div className="card-head"><h2>Charge</h2>{item.power !== 'none' ? <span className={`badge ${CHARGE_BADGE[charge]}`}>{CHARGE_LABEL[charge]}</span> : null}</div>
              {item.power !== 'none' ? (
                <p className="small" style={{ marginTop: 0 }}>
                  {POWER_LABEL[item.power]}. {item.charged_at ? <>Last charged {when(item.charged_at)} ({timeAgoShort(item.charged_at)}).</> : 'No charge logged yet.'}
                  {charge === 'stale' || charge === 'never' ? <><br /><strong>Not charged in over {settings.stale_days} days.</strong> Batteries that sit flat lose capacity.</> : null}
                </p>
              ) : <p className="small muted" style={{ marginTop: 0 }}>{poweredInside} item{poweredInside === 1 ? '' : 's'} inside with a battery.</p>}
              <form action={markCharged}>
                <input type="hidden" name="item" value={item.id} /><input type="hidden" name="back" value={back} />
                <Submit className="btn btn-primary" pendingText="Saving…" disabled={charge === 'today' && !poweredInside}>{charge === 'today' && !poweredInside ? 'Charged today' : poweredInside ? 'Mark charged (with contents)' : 'Mark charged'}</Submit>
              </form>
            </section>
          ) : s.manage ? (
            <form action={setPower} className="card row inv-power-set">
              <input type="hidden" name="item" value={item.id} /><input type="hidden" name="back" value={back} />
              <span className="small muted grow">Battery, or runs on one?</span>
              <button className="btn btn-sm" name="power" value="battery">It&apos;s a battery</button>
              <button className="btn btn-sm" name="power" value="powered">Battery powered</button>
            </form>
          ) : null}

          <section className="card">
            <div className="card-head"><h2>{contents.length ? `In this set (${contents.length})` : 'Set'}</h2>
              {s.manage ? <a className="btn btn-sm" href={`/inventory/new?parent=${code}`}>Add new into it</a> : null}</div>
            {item.parent_code ? (
              <p className="small" style={{ marginTop: 0 }}>Packed in <a href={`/inventory/${item.parent_code}`}><Code code={item.parent_code} /> {item.parent_name}</a>. Booking or checking out the set takes this along.</p>
            ) : null}
            {contents.length ? (
              <ul className="list">
                {contents.map((c) => (
                  <li key={c.id}><Code code={c.code} /><a className="grow" href={`/inventory/${c.code}`}><strong>{c.name}</strong><small>{whereabouts(c)}</small></a>
                    {s.manage ? (
                      <form action={removeFromSet}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value={back} />
                        <button className="btn btn-ghost btn-sm" aria-label={`Take ${c.name} out of the set`}>Take out</button></form>
                    ) : null}</li>
                ))}
              </ul>
            ) : !item.parent_code ? <p className="muted small" style={{ marginTop: 0 }}>Is this a set, like a mic kit or a lens case? Put items in it and they go along when it is booked, checked out or checked in.</p> : null}
            {s.manage ? (
              <form action={addToSet} className="row" style={{ gap: 6, marginTop: 10 }}>
                <input type="hidden" name="parent_id" value={item.id} /><input type="hidden" name="back" value={back} />
                <input name="codes" placeholder="Codes to put in it: 01502 01503" inputMode="numeric" style={{ flex: 1, minWidth: 0 }} aria-label="Codes to put in this set" />
                <Submit className="btn" pendingText="Adding…">Put in</Submit>
              </form>
            ) : null}
          </section>

          <section className="card inv-label-card">
            <div className="card-head"><h2>Label</h2><a className="btn btn-sm" href={`/inventory/labels?codes=${code}`}>Print</a></div>
            <div className="inv-label-preview">
              <Qr text={labelPayload(code, 'id', env.portalUrl)} quiet={2} className="inv-qr" />
              <div><Code code={code} big /><small className="muted">The QR holds just {code}. Scan it in Gear → Scan.</small></div>
            </div>
            <div className="row small" style={{ gap: 6, marginTop: 10 }}>
              <span className="muted grow" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{link}</span>
              <CopyButton text={link}>Copy link</CopyButton>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h2>Bookings</h2><a className="btn btn-sm" href={`/inventory/bookings/new?item=${item.id}`}>Book</a></div>
            {upcoming.length ? (
              <ul className="list">
                {upcoming.map((b) => (
                  <li key={b.id}><a className="grow" href={`/inventory/bookings/${b.id}`}><strong>{b.title}</strong><small>{range(b.starts_at, b.ends_at)} · {names.get(b.booked_by ?? '') ?? 'Someone'}</small></a><span className="badge">{BOOKING_LABEL[b.status]}</span></li>
                ))}
              </ul>
            ) : <p className="muted small" style={{ margin: 0 }}>Nothing booked ahead.</p>}
            {past.length ? (
              <details style={{ marginTop: 8 }}><summary className="small">Earlier ({past.length})</summary>
                <ul className="list">{past.map((b) => <li key={b.id}><a className="grow" href={`/inventory/bookings/${b.id}`}><strong>{b.title}</strong><small>{range(b.starts_at, b.ends_at)}</small></a><span className="badge">{BOOKING_LABEL[b.status]}</span></li>)}</ul>
              </details>
            ) : null}
          </section>
        </div>
      </div>
    </>
  );
}
