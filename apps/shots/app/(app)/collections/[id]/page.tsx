import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCollection, myOrgs } from '@/data';
import { cinderraBoardHref, cinderraReady } from '@/cinderra';
import { deleteCollection, removeFromCollection, saveCollection } from '@/actions';
import { VISIBILITY, label } from '@/vocab';
import { Still } from '@/ui/still';
import { PickAll } from '@/ui/tray';
import { SendCollection } from '@/ui/collection-tools';
import { ActionForm, Confirm } from '@/ui/forms';

export async function generateMetadata(props: PageProps<'/collections/[id]'>): Promise<Metadata> {
  const r = await getCollection((await props.params).id);
  return { title: r?.collection.name ?? 'Collection' };
}

export default async function CollectionPage(props: PageProps<'/collections/[id]'>) {
  const [r, orgs] = await Promise.all([getCollection((await props.params).id), myOrgs()]);
  if (!r) notFound();
  const { collection: c, shots, mine } = r;
  const films = new Set(shots.map((s) => s.film_id)).size;
  return (
    <main>
      <section className="lib-hero">
        <div>
          <Link href="/collections" className="mono dim">← Collections · {label(VISIBILITY, c.visibility)}</Link>
          <h1 className="huge">{c.name}<i>.</i></h1>
          {c.description ? <p className="lede">{c.description}</p> : null}
        </div>
        <div className="bignum"><b>{String(shots.length).padStart(2, '0')}</b><span className="mono">shots · {films} films</span></div>
      </section>

      <div className="col-tools">
        <SendCollection id={c.id} name={c.name} shotIds={shots.map((s) => s.id)} ready={cinderraReady()} boardHref={c.cinderra_board_id ? cinderraBoardHref(c.cinderra_board_id) : null} />
        <div className="stack">
          <PickAll ids={shots.map((s) => s.id)} label="Put all in the tray" />
          {mine ? (
            <details className="card">
              <summary className="mono">Name, notes, who sees it</summary>
              <ActionForm action={saveCollection} id={c.id} submit="Save">
                <label>Name<input name="name" defaultValue={c.name} required /></label>
                <label>Notes<textarea name="description" rows={2} defaultValue={c.description ?? ''} /></label>
                <div className="fields">
                  <label>Visible to<select name="visibility" defaultValue={c.visibility}>{VISIBILITY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                  <label>Company<select name="org_id" defaultValue={c.org_id ?? orgs[0]?.id ?? ''}><option value="">—</option>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
                </div>
              </ActionForm>
              <Confirm action={deleteCollection} id={c.id} label="Delete collection" question="Delete this collection? The shots stay in the library." />
            </details>
          ) : null}
        </div>
      </div>

      {shots.length ? (
        <div className="stills">
          {shots.map((s, i) => (
            <div key={s.id} className="still-wrap">
              <Still shot={s} index={i} />
              {mine ? (
                <form action={removeFromCollection} className="still-x">
                  <input type="hidden" name="collection" value={c.id} /><input type="hidden" name="shot" value={s.id} />
                  <button title="Take out of the collection">×</button>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty"><b className="huge">Empty<i>.</i></b><p className="muted">Pick shots in the <Link href="/">library</Link>, then use the tray to put them here.</p></div>
      )}
    </main>
  );
}
