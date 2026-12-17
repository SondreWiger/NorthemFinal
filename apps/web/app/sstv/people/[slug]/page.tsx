import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { env } from '@northem/core/env';
import { getDivisions, getPersonBundle, getRoster, listProjects, RIDER_DEPARTMENTS } from '@northem/core/queries';
import { projectHref } from '@northem/ui/public';
import { sportName, sportOf } from '@/sstv';
import { EditList, Portrait, RiderGrid } from '@/sstv-ui';

export const revalidate = 600;
// Built on first visit, then served from the cache like the list pages.
export const generateStaticParams = async () => [];

async function load(slug: string) {
  const [bundle, divisions, projects, roster] = await Promise.all([getPersonBundle(slug), getDivisions(), listProjects('sstv', 200), getRoster('sstv')]);
  if (!bundle) return null;
  const me = roster.find((m) => m.person.id === bundle.person.id);
  if (!me) return null; // only people credited on SSTV get a profile here
  return { bundle, divisions, projects, roster, me };
}

export async function generateMetadata(props: PageProps<'/sstv/people/[slug]'>): Promise<Metadata> {
  const d = await load((await props.params).slug);
  return d ? { title: d.bundle.person.name, description: d.bundle.person.bio ?? d.bundle.person.known_for ?? undefined } : { title: 'Not found' };
}

export default async function Profile(props: PageProps<'/sstv/people/[slug]'>) {
  const d = await load((await props.params).slug);
  if (!d) notFound();
  const { bundle, divisions, projects, roster, me } = d;
  const p = bundle.person;
  const sport = sportOf(p.known_for);
  const sstvIds = new Set(projects.map((x) => x.id));
  const mine = projects.filter((x) => me.projects.includes(x.id));
  const elsewhere = bundle.credits.filter((c) => !sstvIds.has(c.project_id));
  const jobs = bundle.credits.filter((c) => sstvIds.has(c.project_id)).map((c) => c.job);
  const alongside = roster.filter((m) => m.person.id !== p.id && m.rider && m.projects.some((id) => me.projects.includes(id)));
  const role = me.rider ? 'Rider' : 'Crew';
  return (
    <article className="v-profile" data-sport={sport ?? undefined}>
      <header className="v-wrap v-prof-hero">
        <div className="v-prof-txt">
          <p className="v-mono v-top-k"><a href={me.rider ? '/riders' : '/crew'}>{role === 'Rider' ? 'Riders' : 'Crew'}</a> / {sportName(sport) ?? role}</p>
          <h1 className="v-prof-name">{p.name.split(' ').map((w, i) => <span key={i}>{w}</span>)}</h1>
          {p.known_for ? <p className="v-prof-role">{p.known_for}</p> : null}
          {p.bio ? <p className="v-lede">{p.bio}</p> : null}
          <dl className="v-prof-facts">
            <div><dt className="v-mono">On SSTV</dt><dd>{String(mine.length).padStart(2, '0')}</dd></div>
            <div><dt className="v-mono">{me.rider ? 'Role' : 'Jobs'}</dt><dd className="v-prof-jobs">{Array.from(new Set(jobs)).join(' / ') || role}</dd></div>
            {elsewhere.length ? <div><dt className="v-mono">Other Northem work</dt><dd>{String(new Set(elsewhere.map((c) => c.project_id)).size).padStart(2, '0')}</dd></div> : null}
          </dl>
          {p.links?.length ? (
            <ul className="v-prof-links">{p.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a></li>)}</ul>
          ) : null}
        </div>
        <Portrait person={p} big />
      </header>

      {mine.length ? (
        <section className="v-wrap v-sec" aria-labelledby="in-h">
          <h2 id="in-h" className="v-group-h"><span>01</span>On the channel</h2>
          <EditList projects={mine} />
        </section>
      ) : null}

      {alongside.length ? (
        <section className="v-wrap v-sec" aria-labelledby="with-h">
          <h2 id="with-h" className="v-group-h"><span>02</span>Rode with</h2>
          <RiderGrid riders={alongside} numbered={false} />
        </section>
      ) : null}

      {elsewhere.length ? (
        <section className="v-wrap v-sec" aria-labelledby="else-h">
          <h2 id="else-h" className="v-group-h"><span>03</span>Elsewhere at Northem</h2>
          <ul className="v-credits">
            {elsewhere.map((c) => (
              <li key={c.id}><a href={projectHref(c.project, divisions, 'sstv')}><b>{c.project.title}</b><span className="v-mono">{[RIDER_DEPARTMENTS.includes(c.department) ? (c.character_name ?? c.job) : c.job, c.project.year].filter(Boolean).join(' / ')}</span></a></li>
            ))}
          </ul>
        </section>
      ) : null}

      {!p.profile_id ? (
        <p className="v-wrap v-claim v-mono">Is this you? <a href={`${env.portalUrl}/login?claim=${p.slug}`}>Ask us to link it to your account</a> and edit it yourself.</p>
      ) : null}
    </article>
  );
}
