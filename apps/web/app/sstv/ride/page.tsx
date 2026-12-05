import type { Metadata } from 'next';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { VTop } from '@/sstv-ui';

export const metadata: Metadata = { title: 'Ride with us', description: 'Riders, brands and crew: get in touch with Spoke Society TV.' };

const WHO = [
  ['Riders', 'Send two or three clips and tell us where you ride. Local spots are as interesting as famous ones.'],
  ['Brands', 'Bikes, skis, boards and kit. We film gear where it gets used, and say clearly when a video is made with a brand.'],
  ['Crew', 'Camera operators who can keep up on a bike or skis, drone pilots and editors who cut action.'],
  ['Places', 'Bike parks, resorts and landowners with terrain worth filming.'],
];

export default function Ride() {
  const c = SITE_CONFIG.sstv;
  return (
    <>
      <VTop kicker="Spoke Society TV / Contact" title="Ride with us" intro={c.form.intro} />
      <section className="v-wrap v-sec-sm v-split">
        <ol className="v-rules">
          {WHO.map(([t, d], i) => <li key={t}><span className="v-mono">{String(i + 1).padStart(2, '0')}</span><b>{t}</b><p>{d}</p></li>)}
        </ol>
        <div className="v-form">
          <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
        </div>
      </section>
    </>
  );
}
