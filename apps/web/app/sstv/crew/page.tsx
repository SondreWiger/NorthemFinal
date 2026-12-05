import type { Metadata } from 'next';
import { siteUrl } from '@northem/core/env';
import { getRoster } from '@northem/core/queries';
import { CrewList, VTop } from '@/sstv-ui';

export const revalidate = 600;
export const metadata: Metadata = { title: 'Crew', description: 'The people behind the camera on Spoke Society TV.' };

export default async function Crew() {
  const crew = (await getRoster('sstv')).filter((m) => !m.rider);
  return (
    <>
      <VTop kicker="Spoke Society TV / Crew" title="Crew" count={crew.length}
        intro={<>Camera, drone, sound and edit. The same people who make <a href={siteUrl('prod', '/')}>Northem Productions</a> films.</>} />
      <section className="v-wrap v-sec-sm">
        {crew.length ? <CrewList crew={crew} /> : <p className="v-lede">No crew listed yet.</p>}
      </section>
      <section className="v-wrap v-sec">
        <a className="v-cta-band" href="/ride"><span className="v-mono">Crew</span><b>Film or edit with us</b><i aria-hidden="true">→</i></a>
      </section>
    </>
  );
}
