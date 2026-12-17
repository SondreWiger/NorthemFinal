import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProjectBundle, getRoster, listProjects, RIDER_DEPARTMENTS } from '@northem/core/queries';
import { KIND_LABEL } from '@northem/core/format';
import { sportName, sportOf, youtubeId } from '@/sstv';
import { EditList, Portrait } from '@/sstv-ui';

export const revalidate = 600;
// Built on first visit, then served from the cache like the list pages.
export const generateStaticParams = async () => [];

async function load(slug: string) {
  const b = await getProjectBundle(slug);
  return b && b.division?.slug === 'sstv' && b.project.visibility !== 'private' ? b : null;
}

export async function generateMetadata(props: PageProps<'/sstv/p/[slug]'>): Promise<Metadata> {
  const b = await load((await props.params).slug);
  return b ? { title: b.project.title, description: b.project.logline ?? undefined } : { title: 'Not found' };
}

export default async function Edit(props: PageProps<'/sstv/p/[slug]'>) {
  const b = await load((await props.params).slug);
  if (!b) notFound();
  const p = b.project;
  const [more, roster] = await Promise.all([listProjects('sstv', 7), getRoster('sstv')]);
  const sport = sportOf(p.genres.join(' '), p.logline, p.title);
  const yt = youtubeId(p.trailer_url);
  const riders = b.credits.filter((c) => RIDER_DEPARTMENTS.includes(c.department.toLowerCase()));
  const crew = b.credits.filter((c) => !RIDER_DEPARTMENTS.includes(c.department.toLowerCase()));
  const person = (id: string) => roster.find((m) => m.person.id === id)?.person;
  const meta = [sportName(sport), KIND_LABEL[p.kind], p.year, p.runtime_minutes ? `${p.runtime_minutes} min` : null, ...p.locations].filter(Boolean);
  const stats = Object.entries(p.stats ?? {});
  const img = p.cover_url || p.poster_url;
  return (
    <article data-sport={sport ?? undefined}>
      <header className="v-wrap v-top">
        <p className="v-mono v-top-k"><a href="/videos#edits">Edits</a> / {meta.join(' / ')}</p>
        <h1 className="v-h2 v-edit-h">{p.title}</h1>
        {p.logline ? <p className="v-lede v-top-intro">{p.logline}</p> : null}
      </header>

      <div className="v-wrap">
        {yt ? (
          <div className="v-player">
            <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`} title={p.title} loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
          </div>
        ) : img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="v-cover" src={img} alt="" />
        ) : (
          <div className="v-cover v-cover-plate" aria-hidden="true"><span>{p.title}</span></div>
        )}
      </div>

      <section className="v-wrap v-sec-sm v-split">
        <div>
          {p.synopsis ? <p className="v-body">{p.synopsis}</p> : null}
          {stats.length ? (
            <dl className="v-stats">{stats.map(([k, v]) => <div key={k}><dd>{String(v)}</dd><dt className="v-mono">{k}</dt></div>)}</dl>
          ) : null}
        </div>
        <div>
          {riders.length ? (
            <>
              <h2 className="v-mono v-kicker">Riders</h2>
              <ul className="v-crew v-crew-tight">
                {riders.map((c) => {
                  const pe = person(c.person_id) ?? { ...c.person, bio: null };
                  return <li key={c.id}><a href={`/people/${c.person.slug}`}><Portrait person={pe} /><strong>{c.person.name}</strong><span className="v-mono">{c.job}</span><i aria-hidden="true">→</i></a></li>;
                })}
              </ul>
            </>
          ) : null}
          {crew.length ? (
            <>
              <h2 className="v-mono v-kicker" style={{ marginTop: 32 }}>Crew</h2>
              <ul className="v-credits">
                {crew.map((c) => <li key={c.id}><a href={`/people/${c.person.slug}`}><b>{c.person.name}</b><span className="v-mono">{c.job}</span></a></li>)}
              </ul>
            </>
          ) : null}
        </div>
      </section>

      {more.filter((x) => x.id !== p.id).length ? (
        <section className="v-wrap v-sec" aria-labelledby="more-h">
          <h2 id="more-h" className="v-group-h"><span>+</span>More edits</h2>
          <EditList projects={more.filter((x) => x.id !== p.id).slice(0, 6)} />
        </section>
      ) : null}
    </article>
  );
}
