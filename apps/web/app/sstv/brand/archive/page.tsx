import type { Metadata } from 'next';
import { VTop } from '@/sstv-ui';
import { Archive } from '@/sstv-brand-ui';
import { BRAND_FILES } from '@/sstv-brand-files';

export const metadata: Metadata = { title: 'Brand archive', description: 'Every Spoke Society TV logo, icon, video graphic and colour file, one download at a time.' };

export default function BrandArchive() {
  return (
    <>
      <VTop kicker="Spoke Society TV / Brand / Archive" title="Archive" count={BRAND_FILES.length}
        intro={<>Every file in the brand kit. Filter it, then download just the one you need. The rules for using them are on the <a href="/brand">brand page</a>.</>} />
      <section className="v-wrap v-sec-sm" aria-label="Files">
        <Archive />
      </section>
    </>
  );
}
