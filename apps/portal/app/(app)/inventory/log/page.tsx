import type { Metadata } from 'next';
import { Empty, PageHeader } from '@northem/ui/app';
import { LOG_GLYPH, LOG_LABEL, when, type InvLog } from '@northem/core/inventory';
import { supabaseServer } from '@northem/core/supabase/server';
import { namesById, requireGear } from '@/inventory/data';
import { Code } from '@/inventory/ui';

export const metadata: Metadata = { title: 'Gear log' };

const KINDS = [
  ['', 'Everything'], ['checkout,checkin,handover', 'Out and in'], ['booked,unbooked', 'Bookings'], ['damage,repaired,lost,found,condition', 'Damage and loss'],
  ['located,audit_found,audit_missing', 'Locations and checks'], ['created,edited,moved,assigned,state', 'Changes'], ['note,photo', 'Notes and photos'],
] as const;

export default async function GearLog(props: PageProps<'/inventory/log'>) {
  const s = await requireGear('/inventory/log');
  const sp = await props.searchParams;
  const kind = typeof sp.kind === 'string' ? sp.kind : '';
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const db = await supabaseServer();
  let q = db.from('inv_log').select('*, item:inv_items(code, name)').eq('org_id', s.org.id);
  if (kind) q = q.in('kind', kind.split(','));
  const { data } = await q.order('at', { ascending: false }).range(page * 100, page * 100 + 99);
  const rows = (data as (InvLog & { item: { code: string; name: string } | null })[]) ?? [];
  const names = await namesById(rows.map((r) => r.actor_id));
  let day = '';
  return (
    <>
      <PageHeader title="Log" sub="Everything that happened to every item, newest first. Nothing here can be edited or deleted." />
      <div className="row inv-chips" style={{ marginBottom: 16 }}>
        {KINDS.map(([k, label]) => <a key={k} className={`badge${kind === k ? ' badge-accent' : ''}`} href={k ? `/inventory/log?kind=${k}` : '/inventory/log'}>{label}</a>)}
      </div>
      {rows.length ? (
        <section className="card">
          <ol className="inv-log">
            {rows.map((l) => {
              const d = when(l.at, { weekday: 'long', day: 'numeric', month: 'long' });
              const head = d !== day ? (day = d) : null;
              return [
                head ? <li key={`d-${l.id}`} className="inv-log-day">{head}</li> : null,
                <li key={l.id} className={`inv-log-${l.kind}`}>
                  <span className="inv-log-glyph" aria-hidden>{LOG_GLYPH[l.kind] ?? '·'}</span>
                  <div>
                    {l.item ? <a href={`/inventory/${l.item.code}`} className="row" style={{ gap: 6, display: 'inline-flex' }}><Code code={l.item.code} /> {l.item.name}</a> : null}
                    <div><strong>{LOG_LABEL[l.kind] ?? l.kind}</strong>{l.message ? <> · {l.message}</> : null}</div>
                    <div className="small faint">{when(l.at, { hour: '2-digit', minute: '2-digit' })}{l.actor_id ? ` · ${names.get(l.actor_id) ?? 'Someone'}` : ''}</div>
                  </div>
                </li>,
              ];
            })}
          </ol>
        </section>
      ) : <Empty title="Nothing logged yet" />}
      <div className="row" style={{ marginTop: 12 }}>
        {page > 0 ? <a className="btn btn-sm" href={`/inventory/log?${new URLSearchParams({ ...(kind ? { kind } : {}), page: String(page - 1) })}`}>Newer</a> : null}
        {rows.length === 100 ? <a className="btn btn-sm" href={`/inventory/log?${new URLSearchParams({ ...(kind ? { kind } : {}), page: String(page + 1) })}`}>Older</a> : null}
      </div>
    </>
  );
}
