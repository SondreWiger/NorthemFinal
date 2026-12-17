import type { Metadata } from 'next';
import { SiteShell } from '@/shell';
import { jet } from '@/fonts/jet';
import { sans } from '@/fonts/sans';
import { space } from '@/fonts/space';
import { fontClass } from '@/fonts';
import { SITE_CONFIG } from '@/sites';
import { houseMeta } from '@/house-meta';
import './site.css';

export const metadata: Metadata = {
  ...houseMeta('dev'),
  title: { absolute: 'Northem Development', template: '%s · Northem Development' },
  description: SITE_CONFIG.dev.description,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteShell site="dev" fonts={fontClass(jet, sans, space)}>{children}</SiteShell>;
}
