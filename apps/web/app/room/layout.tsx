import type { Metadata, Viewport } from 'next';
import './room.css';
import { fontVars } from '../sd/fonts';

// Room (room.northem.group) lives in the main web deployment: proxy.ts
// rewrites the room. host into this folder.

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_ROOM_URL ?? 'https://room.northem.group'),
  title: { absolute: 'Room', template: '%s · Room' },
  description: 'Northem’s room planner: draw walls, doors and windows to scale, place furniture, and walk around it in 3D.',
  icons: { icon: [{ url: '/room/icon.svg', type: 'image/svg+xml' }] },
  appleWebApp: { capable: true, title: 'Room', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { themeColor: '#0e0e0f', viewportFit: 'cover' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`rp ${fontVars}`}>{children}</div>;
}
