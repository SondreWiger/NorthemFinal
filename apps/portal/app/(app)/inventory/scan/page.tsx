import type { Metadata } from 'next';
import { PageHeader } from '@northem/ui/app';
import { range } from '@northem/core/inventory';
import { gearBasics, listBookings, requireGear, teamForPicker } from '@/inventory/data';
import { Scanner } from '@/inventory/scanner';

export const metadata: Metadata = { title: 'Scan gear' };

export default async function Scan(props: PageProps<'/inventory/scan'>) {
  const s = await requireGear('/inventory/scan');
  const sp = await props.searchParams;
  const [team, bookings, { kits }] = await Promise.all([
    teamForPicker(s.org.id),
    listBookings(s.org.id, { from: new Date().toISOString(), to: new Date(Date.now() + 3 * 864e5).toISOString() }),
    gearBasics(s.org.id),
  ]);
  return (
    <>
      <PageHeader title="Scan" sub="Use the camera, a handheld scanner, or type the five digits. Works on a phone." />
      <Scanner me={s.userId} team={team} kits={kits.map((k) => ({ code: k.code, name: k.name }))}
        bookings={bookings.map((b) => ({ id: b.id, title: b.title, when: range(b.starts_at, b.ends_at) }))}
        initial={{ mode: typeof sp.mode === 'string' ? sp.mode : undefined, kit: typeof sp.kit === 'string' ? Number(sp.kit) : undefined, booking: typeof sp.booking === 'string' ? sp.booking : undefined }} />
    </>
  );
}
