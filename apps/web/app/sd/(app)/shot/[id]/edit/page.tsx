import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { facets, getShot, stillUrl } from '@/shots/data';
import { deleteShot, saveShot } from '@/shots/actions';
import { ShotFields } from '@/shots/ui/fields';
import { ActionForm, Confirm } from '@/shots/ui/forms';

export const metadata: Metadata = { title: 'Edit shot' };

export default async function EditShot(props: PageProps<'/sd/shot/[id]/edit'>) {
  const [r, f] = await Promise.all([getShot((await props.params).id), facets()]);
  if (!r || !r.canEdit) notFound();
  const s = r.shot;
  return (
    <main className="page narrow">
      <header className="pagehead"><div>
        <Link href={`/shot/${s.id}`} className="crumb">← {s.film.title}</Link>
        <h1>Edit still</h1>
      </div></header>
      <div className="edit-grid">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="edit-still" src={stillUrl(s.storage_path)} alt="" />
        <ActionForm action={saveShot} id={s.id} submit="Save shot">
          <ShotFields v={s} facets={f} />
        </ActionForm>
      </div>
      <div className="danger"><Confirm action={deleteShot} id={s.id} label="Delete this still" question="Delete this still for everyone?" /></div>
    </main>
  );
}
