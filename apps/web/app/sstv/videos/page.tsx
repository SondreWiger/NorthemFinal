import type { Metadata } from 'next';
import { listProjects } from '@northem/core/queries';
import { SSTV, getSstvVideos, subscribeUrl } from '@/sstv';
import { EditList, SubscribeSlab, VTop, VideoGrid } from '@/sstv-ui';

export const revalidate = 600;
export const metadata: Metadata = { title: 'Videos', description: 'Every Spoke Society TV video, edit and series.' };

export default async function Videos() {
  const [videos, projects] = await Promise.all([getSstvVideos(15), listProjects('sstv', 100)]);
  return (
    <>
      <VTop kicker="Spoke Society TV / Videos" title="Videos" count={videos.length || undefined}
        intro={SSTV.youtubeUrl ? <>Newest first, straight from <a href={SSTV.youtubeUrl}>the YouTube channel</a>.</> : 'Newest first, straight from the YouTube channel.'} />
      <section className="v-wrap v-sec-sm"><VideoGrid videos={videos} slots={9} /></section>
      {projects.length ? (
        <section id="edits" className="v-wrap v-sec" aria-labelledby="edits-h">
          <div className="v-head-row"><h2 id="edits-h" className="v-h2">Edits and series</h2></div>
          <EditList projects={projects} />
        </section>
      ) : null}
      <SubscribeSlab url={subscribeUrl()} />
    </>
  );
}
