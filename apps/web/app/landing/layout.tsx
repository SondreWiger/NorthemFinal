import type { Metadata } from 'next';
import { SiteShell } from '@/shell';
import { space } from '@/fonts/space';
import { sans } from '@/fonts/sans';
import { jet } from '@/fonts/jet';
import { playfair } from '@/fonts/playfair';
import { archivo } from '@/fonts/archivo';
import { bricolage } from '@/fonts/bricolage';
import { fontClass } from '@/fonts';
import { SITE_CONFIG } from '@/sites';
import { houseMeta } from '@/house-meta';
import './site.css';

export const metadata: Metadata = {
  ...houseMeta('landing'),
  title: { absolute: 'Northem', template: '%s · Northem' },
  description: SITE_CONFIG.landing.description,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteShell site="landing" fonts={fontClass(space, sans, jet, playfair, archivo, bricolage)}>{children}</SiteShell>;
}
