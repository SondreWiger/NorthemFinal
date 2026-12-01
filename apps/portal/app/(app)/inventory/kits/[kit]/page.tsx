import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ConfirmSubmit, Empty, Notice, PageHeader, Submit } from '@northem/ui/app';
import { env } from '@northem/core/env';
import { nok, pad2 } from '@northem/core/inventory';
import { gearBasics, listItems, photoUrls, requireGear } from '@/inventory/data';
import { Qr } from '@/inventory/qr';
import { CheckAll } from '@/inventory/client';
import { Code, StatusBadge, Thumb, whereabouts } from '@/inventory/ui';
import { checkForm, deleteKit, saveKit } from '../../actions';

export async function generateMetadata(props: PageProps<'/inventory/kits/[kit]'>): Promise<Metadata> {
  return { title: `Kit ${(await props.params).kit}` };
}

export default async function Kit(props: PageProps<'/inventory/kits/[kit]'>) {
  const { kit: raw } = await props.params;
  const sp = await props.searchParams;
  const s = await requireGear(`/inventory/kits/${raw}`);
  const code = Number(raw);
  if (!/^\d{1,2}$/.test(raw)) notFound();
  const [{ kits, categories, places }, items] = await Promise.all([gearBasics(s.org.id), listItems(s.org.id, { kit: code, status: 'active' })]);
  const kit = kits.find((k) => k.code === code);
  if (!kit) notFound();
  const photos = await photoUrls(items.map((i) => i.cover_path));
  const back = `/inventory/kits/${pad2(code)}`;
  const home = places.find((p) => p.id === kit.home_place_id);
  const value = items.reduce((a, i) => a + Number(i.value_nok ?? 0), 0);
  const byCat = categories.map((c) => ({ c, items: items.filter((i) => i.category_code === c.code) })).filter((g) => g.items.length);

  return (
    <>
      <PageHeader crumbs={[{ href: '/inventory/kits', label: 'Kits' }]}
        title={<span className="row" style={{ gap: 12 }}><span className="inv-kit-no inv-kit-no-big" style={{ ['--kit' as string]: kit.color ?? 'var(--line-2)' }}>{pad2(code)}</span>{kit.name}</span>}
        sub={`${items.length} item${items.length === 1 ? '' : 's'}${value ? ` · ${nok(value)}` : ''}${home ? ` · lives at ${home.name}` : ''}`}
        actions={<>
          <a className="btn" href={`/inventory/scan?mode=audit&kit=${code}`}>Check the kit</a>
          <a className="btn" href={`/inventory/labels?kit=${code}`}>Print labels</a>
          <a className="btn" href={`/inventory/bookings/new?kit=${code}`}>Book kit</a>
          {s.manage ? <a className="btn btn-primary" href={`/inventory/new?kit=${code}`}>Add to kit</a> : null}
        </>} />
      {typeof sp.msg === 'string' ? <Notice kind={/only|need|first|could/i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}

      <div className="inv-item">
        <div className="stack">
          {kit.description ? <section className="card"><p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{kit.description}</p></section> : null}
          {items.length ? (
            <form action={checkForm} className="stack">
              <input type="hidden" name="back" value={back} />
              {byCat.map(({ c, items: list }) => (
                <section key={c.code} className="card">
                  <div className="card-head"><h2>{c.icon} {c.name}</h2><CheckAll name="item" label="Tick all" /></div>
                  <ul className="list">
                    {list.map((i) => (
                      <li key={i.id}>
                        <input type="checkbox" name="item" value={i.id} aria-label={`Select ${i.name}`} />
                        <Thumb src={photos.get(i.cover_path ?? '')} name={i.name} size={36} />
                        <a className="grow" href={`/inventory/${i.code}`}><strong>{i.name}</strong><small>{whereabouts(i)}</small></a>
                        <Code code={i.code} /><StatusBadge status={i.status} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <div className="inv-bulk">
                <span className="small muted">With the ticked gear:</span>
                <button className="btn btn-sm" name="action" value="out">Check out to me</button>
                <button className="btn btn-sm" name="action" value="in">Check in</button>
                <button className="btn btn-sm" formAction="/inventory/labels" formMethod="get">Print labels</button>
              </div>
            </form>
          ) : <Empty title="Nothing in this kit yet">{s.manage ? <a href={`/inventory/new?kit=${code}`}>Add the first item</a> : null}</Empty>}
        </div>
        <div className="stack">
          <section className="card inv-label-card">
            <div className="card-head"><h2>Case label</h2><a className="btn btn-sm" href={`/inventory/labels?kit=${code}&stock=l7160&kitlabel=1`}>Print</a></div>
            <div className="inv-label-preview">
              <Qr text={`K${pad2(code)}`} quiet={2} className="inv-qr" />
              <div><strong>Kit {pad2(code)}</strong><small className="muted">Scanning K{pad2(code)} opens the kit. In Check the kit it starts a count.</small></div>
            </div>
            <small className="faint">Link version: {env.portalUrl.replace(/\/$/, '')}/i/K{pad2(code)}</small>
          </section>
          {s.manage ? (
            <section className="card">
              <h2>Edit kit</h2>
              <form action={saveKit} className="stack" style={{ gap: 10 }}>
                <input type="hidden" name="id" value={kit.id} />
                <div className="field"><label>Number</label><input name="code" type="number" min={0} max={99} defaultValue={kit.code} />
                  <small>Changing it renumbers every item in the kit. Reprint the labels after.</small></div>
                <div className="field"><label>Name</label><input name="name" defaultValue={kit.name} required /></div>
                <div className="field"><label>Colour</label><input name="color" type="color" defaultValue={kit.color ?? '#ff5a1f'} className="swatch" /></div>
                <div className="field"><label>Lives at</label>
                  <select name="home_place_id" defaultValue={kit.home_place_id ?? ''}><option value="">–</option>{places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                <div className="field"><label>What is in it</label><textarea name="description" defaultValue={kit.description ?? ''} /></div>
                <Submit>Save kit</Submit>
              </form>
              {!items.length ? (
                <form action={deleteKit} style={{ marginTop: 10 }}><input type="hidden" name="id" value={kit.id} /><input type="hidden" name="code" value={pad2(code)} /><ConfirmSubmit>Delete kit</ConfirmSubmit></form>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
