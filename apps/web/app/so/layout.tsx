import type { Metadata } from 'next';
import { SiteShell } from '@/shell';
import { bricolage } from '@/fonts/bricolage';
import { jet } from '@/fonts/jet';
import { sans } from '@/fonts/sans';
import { fontClass } from '@/fonts';
import { SITE_CONFIG } from '@/sites';
import { houseMeta } from '@/house-meta';
import './site.css';

export const metadata: Metadata = {
  ...houseMeta('so'),
  title: { absolute: 'SoNorthem', template: '%s · SoNorthem' },
  description: SITE_CONFIG.so.description,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteShell site="so" fonts={fontClass(bricolage, jet, sans)}>{children}</SiteShell>;
}
