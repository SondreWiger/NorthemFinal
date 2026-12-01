import { requireGear } from '@/inventory/data';
import { GearTabs } from '@/inventory/client';

export default async function GearLayout({ children }: { children: React.ReactNode }) {
  const s = await requireGear();
  const tabs = [
    { href: '/inventory', label: 'All gear' },
    { href: '/inventory/scan', label: 'Scan' },
    { href: '/inventory/bookings', label: 'Bookings' },
    { href: '/inventory/charging', label: 'Charging' },
    { href: '/inventory/kits', label: 'Kits' },
    { href: '/inventory/map', label: 'Map' },
    { href: '/inventory/log', label: 'Log' },
    { href: '/inventory/labels', label: 'Labels' },
    ...(s.manage ? [{ href: '/inventory/import', label: 'Import' }, { href: '/inventory/settings', label: 'Settings' }] : []),
  ];
  return (
    <div className="inv">
      <GearTabs items={tabs} />
      {children}
    </div>
  );
}
