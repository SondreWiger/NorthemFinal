import type { Metadata } from 'next';
import { Empty, Notice, PageHeader, Submit } from '@northem/ui/app';
import { nok, pad2 } from '@northem/core/inventory';
import { gearBasics, listItems, requireGear } from '@/inventory/data';
import { saveKit } from '../actions';

export const metadata: Metadata = { title: 'Kits' };

export default async function Kits(props: PageProps<'/inventory/kits'>) {
  const s = await requireGear('/inventory/kits');
  const sp = await props.searchParams;
  const [{ kits, places }, items] = await Promise.all([gearBasics(s.org.id), listItems(s.org.id, { limit: 5000 })]);
  const used = new Set(kits.map((k) => k.code));
  const nextFree = Array.from({ length: 99 }, (_, i) => i + 1).find((n) => !used.has(n)) ?? 0;
  return (
    <>
      <PageHeader title="Kits" sub="A kit is a case or set that travels together. Its number is the first two digits of every code in it." />
      {typeof sp.msg === 'string' ? <Notice kind={/already|only|need|first/i.test(sp.msg) ? 'bad' : 'ok'}>{sp.msg}</Notice> : null}
      {kits.length ? (
        <div className="inv-kits">
          {kits.map((k) => {
            const inKit = items.filter((i) => i.kit_code === k.code);
            const out = inKit.filter((i) => i.state === 'out').length;
            const value = inKit.reduce((a, i) => a + Number(i.value_nok ?? 0), 0);
            return (
              <a key={k.id} href={`/inventory/kits/${pad2(k.code)}`} className="inv-kit" style={{ ['--kit' as string]: k.color ?? 'var(--line-2)' }}>
                <span className="inv-kit-no">{pad2(k.code)}</span>
                <strong>{k.name}</strong>
                <small>{inKit.length} item{inKit.length === 1 ? '' : 's'}{out ? ` · ${out} out` : ''}{value ? ` · ${nok(value)}` : ''}</small>
                {k.description ? <small className="faint">{k.description}</small> : null}
              </a>
            );
          })}
        </div>
      ) : <Empty title="No kits yet" />}
      {s.manage ? (
        <form action={saveKit} className="card form-grid" style={{ marginTop: 24, maxWidth: 720 }}>
          <h2 className="wide" style={{ margin: 0 }}>New kit</h2>
          <div className="field"><label>Number</label><input name="code" type="number" min={0} max={99} defaultValue={nextFree} required /></div>
          <div className="field"><label>Name</label><input name="name" required maxLength={80} placeholder="Camera kit A" /></div>
          <div className="field"><label>Colour</label><input name="color" type="color" defaultValue="#ff5a1f" className="swatch" /></div>
          <div className="field"><label>Lives at</label>
            <select name="home_place_id" defaultValue=""><option value="">–</option>{places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="field wide"><label>What is in it</label><textarea name="description" placeholder="Body, top handle, 3 batteries, charger, cage…" /></div>
          <div className="wide"><Submit>Make kit</Submit></div>
        </form>
      ) : null}
    </>
  );
}
