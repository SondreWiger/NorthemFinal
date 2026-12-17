import type { Metadata } from 'next';
import { SiteShell } from '@/shell';
import { archivo } from '@/fonts/archivo';
import { jet } from '@/fonts/jet';
import { playfair } from '@/fonts/playfair';
import { sans } from '@/fonts/sans';
import { fontClass } from '@/fonts';
import { SITE_CONFIG } from '@/sites';
import { houseMeta } from '@/house-meta';
import './site.css';

export const metadata: Metadata = {
  ...houseMeta('prod'),
  title: { absolute: 'Northem Productions', template: '%s · Northem Productions' },
  description: SITE_CONFIG.prod.description,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteShell site="prod" fonts={fontClass(archivo, jet, playfair, sans)}>{children}</SiteShell>;
}
