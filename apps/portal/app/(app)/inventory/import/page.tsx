import type { Metadata } from 'next';
import { Notice, PageHeader, Submit } from '@northem/ui/app';
import { gearBasics, requireGear } from '@/inventory/data';
import { importItems } from '../actions';

export const metadata: Metadata = { title: 'Import gear' };

export default async function ImportGear(props: PageProps<'/inventory/import'>) {
  const s = await requireGear('/inventory/import');
  const sp = await props.searchParams;
  const { kits, categories } = await gearBasics(s.org.id);
  return (
    <>
      <PageHeader title="Import gear" sub="Paste a list from a spreadsheet to add many items at once." />
      {typeof sp.msg === 'string' ? <Notice kind={/skipped|need/i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}
      <div className="grid-2">
        <form action={importItems} className="card stack">
          <div className="field"><label>One item per line</label>
            <textarea name="rows" className="mono" style={{ minHeight: 280 }} placeholder={'kit, category, item, name, brand, model, serial, value\n1, 2, 10, Top handle, Sony, , , 1200\n1, 2, , FX6 body, Sony, FX6, 5001234, 65000\n1, 6, , V-mount battery, Core SWX, Helix 98, , 3500'} />
            <small>Copy columns straight from Excel or Sheets (tabs work) or type commas. Leave item empty for the next free number. A first line starting with “kit” is skipped.</small></div>
          <label className="check"><input type="checkbox" name="make_kits" defaultChecked /> Make kits that do not exist yet</label>
          <div><Submit pendingText="Importing…">Import</Submit></div>
        </form>
        <section className="card">
          <h2>Numbers to use</h2>
          <h3 className="small muted">Kits</h3>
          <ul className="list">{kits.map((k) => <li key={k.id}><span className="inv-code"><b>{String(k.code).padStart(2, '0')}</b></span><span className="grow">{k.name}</span></li>)}</ul>
          <h3 className="small muted" style={{ marginTop: 12 }}>Categories</h3>
          <ul className="list">{categories.map((c) => <li key={c.code}><span className="inv-code"><i>{c.code}</i></span><span className="grow">{c.icon} {c.name}</span></li>)}</ul>
        </section>
      </div>
    </>
  );
}
