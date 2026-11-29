import { getDivisions, listPeople, listPodcasts, listProjects } from '@northem/core/queries';
import { siteUrl } from '@northem/core/env';
import { KIND_LABEL, STATUS_LABEL } from '@northem/core/format';
import type { Division, Project } from '@northem/core/types';
import { Poster } from '@northem/ui/poster';
import { PodcastList, projectHref } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';

export const revalidate = 60;

const HOUSES = [
  { site: 'prod' as const, slug: 'productions', name: 'Northem Productions', host: 'prod.northem.group',
    line: 'Documentaries, short films and commercials about real people. Small crews, long days, no narrator.' },
  { site: 'dev' as const, slug: 'development', name: 'Northem Development', host: 'dev.northem.group',
    line: 'Websites, apps and platforms. We also build and run our own tools, like Screenplay Studio and Graphite.' },
  { site: 'specprod' as const, slug: 'specprod', name: 'Specprod', host: 'specprod.northem.group',
    line: 'Shoots that need more than a camera crew: storms, glaciers, heights, deep cold.' },
  { site: 'so' as const, slug: 'sonorthem', name: 'SoNorthem', host: 'so.northem.group',
    line: 'Series and channels made for social, planned like television and cut for the phone.' },
];

const ASKS = [
  { href: siteUrl('prod', '/contact'), t: 'Pitch a film or a commercial' },
  { href: siteUrl('dev', '/contact'), t: 'Get a website, app or tool built' },
  { href: siteUrl('specprod', '/contact'), t: 'Book a difficult shoot' },
  { href: siteUrl('so', '/contact'), t: 'Start a social series' },
  { href: '/join', t: 'Work with us, on set or in code' },
  { href: '/press', t: 'Press and interviews' },
];

const hrefFor = (p: Project, ds: Division[]) => projectHref(p, ds, 'landing');
const meta = (p: Project) => [KIND_LABEL[p.kind], p.year, ['released', 'live'].includes(p.status) ? null : STATUS_LABEL[p.status]].filter(Boolean).join(', ');

export default async function Home() {
  const [divisions, projects, people, pods] = await Promise.all([getDivisions(), listProjects(null, 9), listPeople(), listPodcasts(3)]);
  const c = SITE_CONFIG.landing;
  const lead = projects.find((p) => p.cover_url || p.poster_url);
  const rest = projects.filter((p) => p !== lead).slice(0, 6);
  return (
    <>
      <section className="l-hero nm-wrap">
        <div className="l-hero-text">
          <h1>Films, software and the shots nobody else will get.</h1>
          <p className="l-lede">
            Northem is a small group from Oslo. We make documentaries and short films about real people,
            build the tools we wish existed, and take cameras where they usually break.
          </p>
          <p className="l-cta">
            <a className="nm-btn nm-btn-primary" href="#start">Tell us what you&rsquo;re making</a>
            <a className="l-link" href="/work">See the work</a>
          </p>
        </div>
        {lead ? (
          <a className="l-lead" href={hrefFor(lead, divisions)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={(lead.cover_url || lead.poster_url)!} alt="" className={lead.cover_url ? 'is-wide' : 'is-tall'} />
            <span className="l-caption"><strong>{lead.title}</strong> {meta(lead)}</span>
          </a>
        ) : null}
      </section>

      <section className="l-houses nm-wrap" aria-labelledby="houses">
        <h2 id="houses" className="l-h2">Four houses</h2>
        <ul>
          {HOUSES.map((h) => {
            const d = divisions.find((x) => x.slug === h.slug);
            const recent = d ? projects.filter((p) => p.division_id === d.id).slice(0, 3) : [];
            return (
              <li key={h.site} className={`l-house l-house-${h.site}`}>
                <a href={siteUrl(h.site, '/')} className="l-house-name">{d?.name ?? h.name}</a>
                <p>{h.line}</p>
                <p className="l-house-recent">
                  {recent.length ? recent.map((p, i) => (
                    <span key={p.id}>{i ? ', ' : 'Recent: '}<a href={hrefFor(p, divisions)}>{p.title}</a></span>
                  )) : <span>{h.host}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      {rest.length ? (
        <section className="nm-wrap l-section" aria-labelledby="work">
          <div className="l-head"><h2 id="work" className="l-h2">Recent work</h2><a href="/work" className="l-link">All work</a></div>
          <ul className="l-work">
            {rest.map((p) => (
              <li key={p.id}>
                <a href={hrefFor(p, divisions)}>
                  <Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url} year={p.year} />
                  <strong>{p.title}</strong>
                  <small>{meta(p)}</small>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {people.length ? (
        <section className="nm-wrap l-section l-people" aria-labelledby="people">
          <div className="l-head"><h2 id="people" className="l-h2">People</h2><a href="/people" className="l-link">Everyone</a></div>
          <p className="l-sub">The crews change from project to project. These are some of the people in the credits.</p>
          <ul>
            {people.slice(0, 18).map((p) => (
              <li key={p.id}><a href={`/people/${p.slug}`}>{p.name}</a>{p.known_for ? <span>{p.known_for}</span> : null}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {pods.length ? (
        <section className="nm-wrap l-section" aria-labelledby="pod">
          <div className="l-head"><h2 id="pod" className="l-h2">Podcast</h2><a href="/podcast" className="l-link">Every episode</a></div>
          <PodcastList items={pods} showProject />
        </section>
      ) : null}

      <section id="start" className="nm-wrap l-section l-start" aria-labelledby="start-h">
        <div>
          <h2 id="start-h" className="l-h2">Start something</h2>
          <p className="l-sub">Write to the house that fits, or use the form and we&rsquo;ll pass it on. A person reads every message, usually within two working days.</p>
          <ul className="l-asks">
            {ASKS.map((a) => <li key={a.t}><a href={a.href}>{a.t}</a></li>)}
          </ul>
        </div>
        <div className="l-form">
          <h3>{c.form.title}</h3>
          <SiteForm action={submitForm} form={c.form.form} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
        </div>
      </section>
    </>
  );
}
