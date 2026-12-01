import type { Metadata } from 'next';
import { Notice, PageHeader } from '@northem/ui/app';
import { env } from '@northem/core/env';
import { LABEL_STOCKS, labelPayload, labelStock, pad2, type InvItemRow, type InvKit } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { gearBasics, listItems, requireGear } from '@/inventory/data';
import { Qr } from '@/inventory/qr';
import { PrintButton } from '@/inventory/client';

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

  const { kits } = await gearBasics(s.org.id);
  let items: InvItemRow[] = [];
  const ids = many('item').filter(Boolean);
  const codes = one('codes').split(/[\s,]+/).filter((c) => /^\d{5}$/.test(c));
  if (ids.length || codes.length) {
    const db = await supabaseServer();
    const q = db.from('inv_items_v').select('*').eq('org_id', s.org.id);
    const { data } = await (ids.length ? q.in('id', ids.slice(0, 500)) : q.in('code', codes.slice(0, 500))).order('code');
    items = (data as InvItemRow[]) ?? [];
  } else if (one('kit') !== '' || one('category') !== '' || one('all')) {
    items = await listItems(s.org.id, { kit: one('kit') !== '' ? Number(one('kit')) : undefined, category: one('category') !== '' ? Number(one('category')) : undefined });
  }

  const labels: Label[] = [];
  if (kitLabels) {
    const chosen = one('kit') !== '' ? kits.filter((k) => k.code === Number(one('kit'))) : kits.filter((k) => k.code !== 0);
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
        <form method="get" className="card form-grid inv-label-form">
          {ids.map((i) => <input key={i} type="hidden" name="item" value={i} />)}
          {keep('codes')}{keep('all')}
          <div className="field"><label>What</label>
            <select name="kit" defaultValue={one('kit')}>
              <option value="">{ids.length || codes.length ? `The ${items.length} picked` : 'Choose a kit…'}</option>
              {kits.map((k) => <option key={k.id} value={k.code}>Kit {pad2(k.code)} {k.name}</option>)}
            </select>
            <small><a href="/inventory/labels?all=1">Everything</a> · pick items on the <a href="/inventory">gear list</a> and press Print labels.</small></div>
          <div className="field"><label>Label stock</label>
            <select name="stock" defaultValue={stock.id}>{LABEL_STOCKS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <small>{stock.hint}</small></div>
          <div className="field"><label>QR holds</label>
            <select name="mode" defaultValue={mode}><option value="id">Just the code (smallest)</option><option value="link">A link (opens in any phone camera)</option></select></div>
          <div className="field"><label>Type</label>
            <select name="kitlabel" defaultValue={kitLabels ? '1' : ''}><option value="">Item labels</option><option value="1">Case labels for kits</option></select></div>
          <div className="field"><label>Copies of each</label><input name="copies" type="number" min={1} max={20} defaultValue={copies} /></div>
          {stock.sheet ? <div className="field"><label>Skip used labels</label><input name="skip" type="number" min={0} max={400} defaultValue={skip} /><small>For a half-used sheet: how many spots to leave empty at the start.</small></div> : null}
          <div className="wide row"><button className="btn">Update preview</button><span className="muted small">{pages.length} page{pages.length === 1 ? '' : 's'}</span></div>
        </form>
        {!labels.length ? <Notice>Choose a kit, “Everything”, or pick items on the gear list.</Notice> : null}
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
