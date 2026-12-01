import type { Metadata } from 'next';
import { Notice, PageHeader, Submit } from '@northem/ui/app';
import { CONDITION_LABEL, INV_CONDITIONS } from '@northem/core/inventory';
import { gearBasics, projectsForPicker, requireGear } from '@/inventory/data';
import { createItem } from '../actions';

export const metadata: Metadata = { title: 'Add gear' };

export default async function NewItem(props: PageProps<'/inventory/new'>) {
  const s = await requireGear('/inventory/new');
  const sp = await props.searchParams;
  const [{ kits, categories }, projects] = await Promise.all([gearBasics(s.org.id), projectsForPicker(s.org.id)]);
  const kit = typeof sp.kit === 'string' ? sp.kit : String(kits.find((k) => k.code !== 0)?.code ?? 0);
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
        <div className="field"><label>Value (NOK)</label><input name="value_nok" type="number" min={0} step="1" /></div>
        <div className="field"><label>Bought</label><input name="purchased_at" type="date" /></div>
        <div className="field"><label>Warranty until</label><input name="warranty_until" type="date" /></div>
        <div className="field"><label>Production</label>
          <select name="project_id" defaultValue=""><option value="">None</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
        <div className="field"><label>Tags</label><input name="tags" placeholder="v-mount, 4k, rental" /></div>
        <div className="field wide"><label>Photos</label><input type="file" name="photos" accept="image/*" multiple /></div>
        <div className="field wide"><label>Notes</label><textarea name="description" placeholder="What is in it, quirks, how to pack it" /></div>
        <div className="wide row"><Submit pendingText="Adding…">Add gear</Submit><a href="/inventory" className="btn btn-ghost">Cancel</a></div>
      </form>
    </>
  );
}
