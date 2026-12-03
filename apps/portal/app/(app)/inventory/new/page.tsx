import type { Metadata } from 'next';
import { Notice, PageHeader, Submit } from '@northem/ui/app';
import { CONDITION_LABEL, INV_CONDITIONS, INV_POWER, POWER_LABEL } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { gearBasics, itemByCode, projectsForPicker, requireGear } from '@/inventory/data';
import { AddGearWizard } from '@/inventory/wizard';
import { PhotoInput } from '@/inventory/client';
import { createItem } from '../actions';

export const metadata: Metadata = { title: 'Add gear' };

export default async function NewItem(props: PageProps<'/inventory/new'>) {
  const s = await requireGear('/inventory/new');
  const sp = await props.searchParams;
  const [{ kits, categories }, projects] = await Promise.all([gearBasics(s.org.id), projectsForPicker(s.org.id)]);
  const kit = typeof sp.kit === 'string' ? sp.kit : String(kits.find((k) => k.code !== 0)?.code ?? 0);

  // Step by step by default (made for a phone); the one-page form is still there for a desk.
  if (sp.classic !== '1') {
    const db = await supabaseServer();
    const { data: rows } = await db.from('inv_items').select('kit_code').eq('org_id', s.org.id).neq('state', 'retired').limit(10000);
    const count = new Map<number, number>();
    for (const r of (rows as { kit_code: number }[]) ?? []) count.set(r.kit_code, (count.get(r.kit_code) ?? 0) + 1);
    const parent = typeof sp.parent === 'string' && /^\d{5}$/.test(sp.parent) ? await itemByCode(s.org.id, sp.parent) : null;
    return (
      <>
        <PageHeader crumbs={[{ href: '/inventory', label: 'Gear' }]} title={parent ? `Add to ${parent.name}` : 'Add gear'}
          actions={<a href="/inventory/new?classic=1" className="btn btn-ghost btn-sm">One-page form</a>} />
        <AddGearWizard
          kits={kits.map((k) => ({ code: k.code, name: k.name, color: k.color, count: count.get(k.code) ?? 0 }))}
          categories={categories.map((c) => ({ code: c.code, name: c.name, icon: c.icon }))}
          projects={projects.map((p) => ({ id: p.id, title: p.title }))}
          canManage={s.manage}
          parent={parent ? { id: parent.id, code: parent.code, name: parent.name } : undefined}
          initialKit={parent ? parent.kit_code : typeof sp.kit === 'string' && /^\d{1,2}$/.test(sp.kit) ? Number(sp.kit) : undefined} />
      </>
    );
  }
  return (
    <>
      <PageHeader crumbs={[{ href: '/inventory', label: 'Gear' }]} title="Add gear"
        sub="The code is kit + category + item number: 01210 is kit 01, camera (2), item 10. Leave the number empty to take the next free one." />
      {typeof sp.msg === 'string' ? <Notice kind="bad">{sp.msg}</Notice> : null}
      {!s.manage ? <Notice kind="bad">You need the &quot;Manage gear inventory&quot; permission to add gear. Ask an admin.</Notice> : null}
      <form action={createItem} className="card form-grid" style={{ maxWidth: 820 }}>
        <div className="field wide"><label htmlFor="name">Name</label><input id="name" name="name" required maxLength={200} placeholder="Top handle, FX6 body, 24-70 f/2.8…" autoFocus /></div>
        <div className="field"><label>Kit</label>
          <select name="kit_code" defaultValue={kit}>{kits.map((k) => <option key={k.id} value={k.code}>{String(k.code).padStart(2, '0')} {k.name}</option>)}</select>
          <small><a href="/inventory/kits">Make a new kit</a></small></div>
        <div className="field"><label>Category</label>
          <select name="category_code" defaultValue={typeof sp.category === 'string' ? sp.category : '2'}>{categories.map((c) => <option key={c.code} value={c.code}>{c.code} {c.icon} {c.name}</option>)}</select></div>
        <div className="field"><label>Item number</label><input name="item_no" type="number" min={0} max={99} placeholder="Next free" /></div>
        <div className="field"><label>How many</label><input name="copies" type="number" min={1} max={20} defaultValue={1} />
          <small>Several identical items (batteries, cables) get numbers in a row and #1, #2… after the name.</small></div>
        <div className="field"><label>Brand</label><input name="brand" placeholder="Sony" /></div>
        <div className="field"><label>Model</label><input name="model" placeholder="FX6" /></div>
        <div className="field"><label>Serial number</label><input name="serial" /></div>
        <div className="field"><label>Condition</label>
          <select name="condition" defaultValue="good">{INV_CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABEL[c]}</option>)}</select></div>
        <div className="field"><label>Power</label>
          <select name="power" defaultValue="none">{INV_POWER.map((p) => <option key={p} value={p}>{POWER_LABEL[p]}</option>)}</select></div>
        <div className="field"><label>Value (NOK)</label><input name="value_nok" type="number" min={0} step="1" /></div>
        <div className="field"><label>Bought</label><input name="purchased_at" type="date" /></div>
        <div className="field"><label>Warranty until</label><input name="warranty_until" type="date" /></div>
        <div className="field"><label>Production</label>
          <select name="project_id" defaultValue=""><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
        <div className="field"><label>Tags</label><input name="tags" placeholder="v-mount, 4k, rental" /></div>
        <div className="field wide"><label>Photos</label><PhotoInput name="photos" multiple /></div>
        <div className="field wide"><label>Notes</label><textarea name="description" placeholder="What is in it, quirks, how to pack it" /></div>
        <div className="wide row"><Submit pendingText="Adding…">Add gear</Submit><a href="/inventory" className="btn btn-ghost">Cancel</a><a href="/inventory/new" className="btn btn-ghost">Step by step</a></div>
      </form>
    </>
  );
}
