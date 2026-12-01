import type { Metadata } from 'next';
import { Notice, PageHeader } from '@northem/ui/app';
import { env } from '@northem/core/env';
import { LABEL_STOCKS, labelPayload, labelStock, pad2, type InvItemRow, type InvKit } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { gearBasics, listItems, requireGear } from '@/inventory/data';
import { Qr } from '@/inventory/qr';
import { PrintButton } from '@/inventory/client';
import { markLabelsPrinted } from '../actions';

export const metadata: Metadata = { title: 'Labels' };

type Label = { key: string; qr: string; code: string; name: string; sub: string; kit?: InvKit; contents?: string };

/**
 * Label sheets and tape. The QR holds the bare code by default (21×21, the
 * smallest QR there is, so it still scans at 7 mm); "link" labels open the
 * item in any phone camera but need a few millimetres more.
 */
export default async function Labels(props: PageProps<'/inventory/labels'>) {
  const s = await requireGear('/inventory/labels');
  const sp = await props.searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : Array.isArray(sp[k]) ? (sp[k] as string[])[0] : '');
  const many = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[]) : typeof sp[k] === 'string' ? [sp[k] as string] : []);
  const stock = labelStock(one('stock') || (sp.kitlabel ? 'l7160' : undefined));
  const mode = one('mode') === 'link' ? 'link' : 'id';
  const skip = Math.min(Math.max(Number(one('skip')) || 0, 0), 400);
  const copies = Math.min(Math.max(Number(one('copies')) || 1, 1), 20);
  const kitLabels = one('kitlabel') === '1';

  const { kits, categories } = await gearBasics(s.org.id);
  const pickKits = many('kit').filter((k) => /^\d{1,2}$/.test(k)).map(Number);
  const pickCats = many('category').filter((c) => /^\d$/.test(c)).map(Number);
  const onlyNew = one('new') === '1';
  const byFilter = pickKits.length > 0 || pickCats.length > 0 || onlyNew || one('all') !== '';
  let items: InvItemRow[] = [];
  const ids = many('item').filter(Boolean);
  const codes = one('codes').split(/[\s,]+/).filter((c) => /^\d{5}$/.test(c));
  // Ticked items win when they came from the gear list or from "use only the ticked ones";
  // otherwise kits, categories and "only new" choose.
  const useIds = (ids.length > 0 && (one('pick') === '1' || !byFilter)) || (codes.length > 0 && !byFilter);
  if (useIds) {
    const db = await supabaseServer();
    const q = db.from('inv_items_v').select('*').eq('org_id', s.org.id);
    const { data } = await (ids.length ? q.in('id', ids.slice(0, 1000)) : q.in('code', codes.slice(0, 1000))).order('code');
    items = (data as InvItemRow[]) ?? [];
  } else if (byFilter) {
    items = await listItems(s.org.id, { kits: pickKits, categories: pickCats, needsLabel: onlyNew, limit: 2000 });
  }
  const db0 = await supabaseServer();
  const { count: newCount } = await db0.from('inv_items_v').select('id', { count: 'exact', head: true })
    .eq('org_id', s.org.id).eq('needs_label', true).neq('state', 'retired');
  const here = (() => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) for (const x of Array.isArray(v) ? v : v != null ? [v] : []) u.append(k, x);
    u.delete('msg');
    return `/inventory/labels?${u.toString()}`;
  })();

  const labels: Label[] = [];
  if (kitLabels) {
    const chosen = pickKits.length ? kits.filter((k) => pickKits.includes(k.code)) : kits.filter((k) => k.code !== 0);
    const all = await listItems(s.org.id, { limit: 5000 });
    for (const k of chosen) {
      const inKit = all.filter((i) => i.kit_code === k.code);
      labels.push({ key: k.id, qr: labelPayload(`K${pad2(k.code)}`, mode, env.portalUrl),
        code: `K${pad2(k.code)}`, name: k.name, sub: `${inKit.length} items`, kit: k,
        contents: inKit.map((i) => `${i.code} ${i.name}`).join(' · ') });
    }
  } else {
    for (const i of items) labels.push({ key: i.id, qr: labelPayload(i.code, mode, env.portalUrl), code: i.code, name: i.name, sub: i.kit_name });
  }
  const run: (Label | null)[] = [...Array<null>(skip).fill(null), ...labels.flatMap((l) => Array.from({ length: copies }, () => l))];
  const per = stock.sheet ? stock.sheet.cols * stock.sheet.rows : 1;
  const pages: (Label | null)[][] = [];
  for (let i = 0; i < run.length; i += per) pages.push(run.slice(i, i + per));
  const pageSize = stock.sheet ? (stock.sheet.page === 'A4' ? { w: 210, h: 297 } : { w: 215.9, h: 279.4 }) : { w: stock.w, h: stock.h };
  const keep = (k: string) => (one(k) ? [<input key={k} type="hidden" name={k} value={one(k)} />] : []);

  return (
    <>
      <style>{`
        @page { size: ${pageSize.w}mm ${pageSize.h}mm; margin: 0; }
        .inv-sheet { --lw: ${stock.w}mm; --lh: ${stock.h}mm; width: ${pageSize.w}mm; height: ${pageSize.h}mm;
          ${stock.sheet ? `padding: ${stock.sheet.top}mm 0 0 ${stock.sheet.left}mm; grid-template-columns: repeat(${stock.sheet.cols}, var(--lw)); grid-auto-rows: var(--lh); column-gap: ${stock.sheet.gapX}mm; row-gap: ${stock.sheet.gapY}mm;` : 'padding: 0; grid-template-columns: var(--lw); grid-auto-rows: var(--lh);'} }
      `}</style>
      <div className="inv-no-print">
        <PageHeader title="Labels" sub="Tiny QR labels for every item, and bigger ones for cases. Print at 100% (no “fit to page”)." actions={<PrintButton>Print {labels.length * copies} label{labels.length * copies === 1 ? '' : 's'}</PrintButton>} />
        {typeof sp.msg === 'string' ? <Notice kind="ok">{sp.msg}</Notice> : null}
        <div className="inv-label-bar">
          <a className="btn btn-sm" href="/inventory/labels?new=1">All new labels{newCount ? ` (${newCount})` : ''}</a>
          <a className="btn btn-sm btn-ghost" href="/inventory/labels?all=1">Everything</a>
          <a className="btn btn-sm btn-ghost" href="/inventory/labels?kitlabel=1">Case labels for every kit</a>
          <a className="btn btn-sm btn-ghost" href="/inventory">Pick on the gear list</a>
        </div>
        <form method="get" className="card form-grid inv-label-form">
          {codes.length && !ids.length ? keep('codes') : null}
          {one('all') ? keep('all') : null}
          <div className="field wide"><label>Kits</label>
            <div className="inv-pick">{kits.map((k) => (
              <label key={k.id}><input type="checkbox" name="kit" value={k.code} defaultChecked={pickKits.includes(k.code)} />{pad2(k.code)} {k.name}</label>
            ))}</div>
            <small>None ticked means all kits.</small></div>
          {!kitLabels ? (
            <div className="field wide"><label>Categories</label>
              <div className="inv-pick">{categories.map((c) => (
                <label key={c.code}><input type="checkbox" name="category" value={c.code} defaultChecked={pickCats.includes(c.code)} />{c.icon} {c.name}</label>
              ))}</div></div>
          ) : null}
          {!kitLabels ? (
            <div className="field wide"><div className="inv-pick">
              <label><input type="checkbox" name="new" value="1" defaultChecked={onlyNew} />Only gear without a printed label, or whose code changed</label>
            </div></div>
          ) : null}
          <div className="field"><label>Label stock</label>
            <select name="stock" defaultValue={stock.id}>{LABEL_STOCKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <small>{stock.hint}</small></div>
          <div className="field"><label>QR holds</label>
            <select name="mode" defaultValue={mode}><option value="id">Just the code (smallest)</option><option value="link">A link (opens in any phone camera)</option></select></div>
          <div className="field"><label>Type</label>
            <select name="kitlabel" defaultValue={kitLabels ? '1' : ''}><option value="">Item labels</option><option value="1">Case labels for kits</option></select></div>
          <div className="field"><label>Copies of each</label><input name="copies" type="number" min={1} max={20} defaultValue={copies} /></div>
          {stock.sheet ? <div className="field"><label>Skip used labels</label><input name="skip" type="number" min={0} max={400} defaultValue={skip} /><small>For a half-used sheet: how many spots to leave empty at the start.</small></div> : null}
          {!kitLabels && items.length ? (
            <details className="wide" open={useIds && ids.length > 0}>
              <summary>{items.length} item{items.length === 1 ? '' : 's'} · untick any you don&apos;t want</summary>
              <div className="inv-pick-list">
                {items.map((i) => (
                  <label key={i.id}><input type="checkbox" name="item" value={i.id} defaultChecked />
                    <span className="mono">{i.code}</span><span>{i.name}</span>
                    {i.needs_label ? <span className="badge badge-info inv-new">New</span> : null}</label>
                ))}
              </div>
              <button className="btn btn-sm" name="pick" value="1">Use only the ticked ones</button>
            </details>
          ) : null}
          <div className="wide row"><button className="btn">Update preview</button><span className="muted small">{labels.length * copies} label{labels.length * copies === 1 ? '' : 's'} on {pages.length} page{pages.length === 1 ? '' : 's'}</span></div>
        </form>
        {!kitLabels && items.length ? (
          <form action={markLabelsPrinted} className="inv-label-bar">
            {items.map((i) => <input key={i.id} type="hidden" name="item" value={i.id} />)}
            <input type="hidden" name="back" value={here} />
            <button className="btn btn-sm">Mark these {items.length} as printed</button>
            <span className="small muted">After printing, so they drop off “All new labels”.</span>
          </form>
        ) : null}
        {!labels.length ? <Notice>{onlyNew ? 'Every item has an up-to-date label.' : 'Tick kits or categories, press “All new labels”, or pick items on the gear list.'}</Notice> : null}
      </div>

      <div className={`inv-sheets inv-stock-${stock.layout}${stock.sheet ? '' : ' inv-roll'}`}>
        {pages.map((p, n) => (
          <div key={n} className="inv-sheet">
            {p.map((l, i) => l ? (
              <div key={`${l.key}-${i}`} className={`inv-lbl inv-lbl-${stock.layout}${l.kit ? ' inv-lbl-kit' : ''}`}>
                {stock.layout === 'flag' ? (
                  <>
                    <LabelFace l={l} org={s.org.name} />
                    <span className="inv-lbl-fold" aria-hidden />
                    <LabelFace l={l} org={s.org.name} />
                  </>
                ) : <LabelFace l={l} org={s.org.name} layout={stock.layout} />}
              </div>
            ) : <div key={`skip-${i}`} className="inv-lbl inv-lbl-skip" />)}
          </div>
        ))}
      </div>
    </>
  );
}

function LabelFace({ l, org, layout = 'row' }: { l: Label; org: string; layout?: string }) {
  if (layout === 'micro') return (<><Qr text={l.qr} quiet={0} className="inv-lbl-qr" /><span className="inv-lbl-code">{l.code}</span></>);
  if (layout === 'card') return (
    <>
      <Qr text={l.qr} quiet={0} className="inv-lbl-qr" />
      <span className="inv-lbl-text">
        <span className="inv-lbl-org">{org}</span>
        <span className="inv-lbl-code">{l.kit ? `KIT ${l.code.slice(1)}` : l.code}</span>
        <span className="inv-lbl-name">{l.name}</span>
        {l.contents ? <span className="inv-lbl-contents">{l.contents}</span> : <span className="inv-lbl-sub">{l.sub}</span>}
      </span>
    </>
  );
  return (
    <>
      <Qr text={l.qr} quiet={0} className="inv-lbl-qr" />
      <span className="inv-lbl-text">
        <span className="inv-lbl-code">{l.code}</span>
        <span className="inv-lbl-name">{l.name}</span>
      </span>
    </>
  );
}
