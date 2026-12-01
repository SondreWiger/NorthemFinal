import type { Metadata } from 'next';
import { Empty, PageHeader } from '@northem/ui/app';
import { STATUS_LABEL, when } from '@northem/core/inventory';
import { gearBasics, listItems, requireGear } from '@/inventory/data';
import { GearMap } from '@/inventory/map';
import { Code, StatusBadge } from '@/inventory/ui';

export const metadata: Metadata = { title: 'Gear map' };

const COLOR: Record<string, string> = { available: '#3ccf91', booked: '#6aa8ff', out: '#ff5a1f', overdue: '#ff5d5d', repair: '#f5b942', lost: '#ff5d5d', retired: '#6b6b74' };

export default async function GearMapPage(props: PageProps<'/inventory/map'>) {
  const s = await requireGear('/inventory/map');
  const sp = await props.searchParams;
  const status = typeof sp.status === 'string' ? sp.status : '';
  const [{ places }, items] = await Promise.all([gearBasics(s.org.id), listItems(s.org.id, { status: status || undefined })]);
  const located = items.filter((i) => i.last_lat != null && i.last_lng != null);
  // Several items at one spot (a kit in a case) would hide each other; spread them a few metres apart.
  const seen = new Map<string, number>();
  const pins = located.map((i) => {
    const k = `${i.last_lat!.toFixed(4)},${i.last_lng!.toFixed(4)}`;
    const n = seen.get(k) ?? 0; seen.set(k, n + 1);
    const a = n * 2.4, r = n ? 0.00004 * Math.sqrt(n) : 0;
    return {
      lat: i.last_lat! + r * Math.sin(a), lng: i.last_lng! + r * Math.cos(a), label: `${i.code} ${i.name}`, code: i.code,
      sub: `${STATUS_LABEL[i.status]}${i.last_place ? ` · ${i.last_place}` : ''} · ${when(i.last_seen_at)}`, href: `/inventory/${i.code}`, color: COLOR[i.status],
    };
  });
  const recent = [...located].sort((a, b) => (b.last_seen_at ?? '').localeCompare(a.last_seen_at ?? '')).slice(0, 30);
  return (
    <>
      <PageHeader title="Map" sub={`Where each item was last seen. ${located.length} of ${items.length} have a location; scanning with location on adds the rest.`} />
      <div className="row inv-chips" style={{ marginBottom: 12 }}>
        {['', 'available', 'out', 'overdue', 'booked', 'repair', 'lost'].map((k) => (
          <a key={k} className={`badge${status === k ? ' badge-accent' : ''}`} href={k ? `/inventory/map?status=${k}` : '/inventory/map'}>
            {k ? <span className="dot" style={{ background: COLOR[k] }} /> : null}{k ? STATUS_LABEL[k as keyof typeof STATUS_LABEL] : 'Everything'}
          </a>
        ))}
      </div>
      <GearMap pins={pins} places={places.map((p) => ({ lat: p.lat, lng: p.lng, radius: p.radius_m, name: p.name }))} height={520} />
      <h2 style={{ fontSize: 16, margin: '24px 0 10px' }}>Recently seen</h2>
      {recent.length ? (
        <ul className="list card">
          {recent.map((i) => (
            <li key={i.id}><Code code={i.code} /><a className="grow" href={`/inventory/${i.code}`}><strong>{i.name}</strong><small>{i.last_place ?? `${i.last_lat!.toFixed(4)}, ${i.last_lng!.toFixed(4)}`} · {when(i.last_seen_at)}</small></a><StatusBadge status={i.status} /></li>
          ))}
        </ul>
      ) : <Empty title="No locations yet">Turn on “Record where I am” when you scan, or pin an item from its page.</Empty>}
    </>
  );
}
