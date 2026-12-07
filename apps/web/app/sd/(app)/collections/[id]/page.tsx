import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCollection, myOrgs } from '@/shots/data';
import { cinderraBoardHref, cinderraReady } from '@/shots/cinderra';
import { deleteCollection, removeFromCollection, saveCollection } from '@/shots/actions';
import { VISIBILITY, label } from '@/shots/vocab';
import { Still } from '@/shots/ui/still';
import { PickAll } from '@/shots/ui/tray';
import { SendCollection } from '@/shots/ui/collection-tools';
import { ActionForm, Confirm } from '@/shots/ui/forms';

export async function generateMetadata(props: PageProps<'/sd/collections/[id]'>): Promise<Metadata> {
  const r = await getCollection((await props.params).id);
  return { title: r?.collection.name ?? 'Collection' };
}

export default async function CollectionPage(props: PageProps<'/sd/collections/[id]'>) {
  const [r, orgs] = await Promise.all([getCollection((await props.params).id), myOrgs()]);
  if (!r) notFound();
  const { collection: c, shots, mine } = r;
  const films = new Set(shots.map((s) => s.film_id)).size;
  return (
    <main className="page">
      <Link href="/collections" className="crumb">← Collections</Link>
      <header className="pagehead">
        <div>
          <h1>{c.name}</h1>
          <p className="dim">{shots.length} stills from {films} {films === 1 ? 'film' : 'films'} · {label(VISIBILITY, c.visibility)}{c.description ? ` · ${c.description}` : ''}</p>
        </div>
        <div className="send">
          <PickAll ids={shots.map((s) => s.id)} label="Select all" />
          <SendCollection id={c.id} name={c.name} shotIds={shots.map((s) => s.id)} ready={cinderraReady()} boardHref={c.cinderra_board_id ? cinderraBoardHref(c.cinderra_board_id) : null} />
        </div>
      </header>

      {mine ? (
        <details className="card" style={{ marginBottom: 16 }}>
          <summary>Settings</summary>
          <ActionForm action={saveCollection} id={c.id} submit="Save">
            <label>Name<input name="name" defaultValue={c.name} required /></label>
            <label>Notes<textarea name="description" rows={2} defaultValue={c.description ?? ''} /></label>
            <div className="fields">
              <label>Visible to<select name="visibility" defaultValue={c.visibility}>{VISIBILITY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label>Company<select name="org_id" defaultValue={c.org_id ?? orgs[0]?.id ?? ''}><option value="">—</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
            </div>
          </ActionForm>
          <Confirm action={deleteCollection} id={c.id} label="Delete collection" question="Delete this collection? The stills stay in the library." />
        </details>
      ) : null}

      {shots.length ? (
        <div className="grid">
          {shots.map((s, i) => (
            <Still key={s.id} shot={s} index={i} extra={mine ? (
              <form action={removeFromCollection} className="cell-x">
                <input type="hidden" name="collection" value={c.id} /><input type="hidden" name="shot" value={s.id} />
                <button title="Remove from collection" aria-label="Remove from collection">×</button>
              </form>
            ) : null} />
          ))}
        </div>
      ) : (
        <div className="empty"><b>This collection is empty.</b><span>Select stills in the <Link href="/">library</Link>, then choose Add to collection.</span></div>
      )}
    </main>
  );
}
