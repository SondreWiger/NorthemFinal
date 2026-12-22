import { getDivisions, listOpenings, listPeople, listPodcasts, listProjects } from '@northem/core/queries';
import { getCasting, roleCount } from '@northem/core/casting';
import { siteUrl } from '@northem/core/env';
import { STATUS_LABEL } from '@northem/core/format';
import type { Division, Project } from '@northem/core/types';
import { PodcastList, projectHref } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { Kinetic, Mosaic, Ticker } from '@/bits';
import { TOOLS } from '@/tools';

export const revalidate = 60;

const IN_MOTION = ['pre_production', 'production', 'post_production', 'building', 'beta'];

const HOUSES = [
  { site: 'prod' as const, slug: 'productions', name: 'Productions', word: 'films',
    line: 'Short films from Larvik: drama, shadows, a zombie or two. One documentary so far.' },
  { site: 'dev' as const, slug: 'development', name: 'Development', word: 'software',
    line: 'Websites, apps and our own tools. Screenplay Studio, Cinderra, Graphite, Stillroom.' },
  { site: 'specprod' as const, slug: 'specprod', name: 'Specprod', word: 'hard shots',
    line: 'Ropes, drones and bad weather. We are building the crew now, starting slow.' },
  { site: 'so' as const, slug: 'sonorthem', name: 'SoNorthem', word: 'series for your phone',
    line: 'Series made for the phone. Still being set up, and open to ideas.' },
];

const ASKS = [
  { href: siteUrl('prod', '/contact'), t: 'Pitch a film' },
  { href: siteUrl('dev', '/contact'), t: 'Get something built' },
  { href: siteUrl('specprod', '/contact'), t: 'Ask about a hard shoot' },
  { href: siteUrl('so', '/contact'), t: 'Pitch a series' },
  { href: '/join', t: 'Work with us' },
  { href: '/press', t: 'Press' },
];

const hrefFor = (p: Project, ds: Division[]) => projectHref(p, ds, 'landing');

export default async function Home() {
  const [divisions, projects, people, pods, openings, casting] = await Promise.all([
    getDivisions(), listProjects(null, 12), listPeople(), listPodcasts(3), listOpenings(null), getCasting(),
  ]);
  const c = SITE_CONFIG.landing;
  const moving = projects.filter((p) => IN_MOTION.includes(p.status));
  const roles = roleCount(casting);
  const word = (h: (typeof HOUSES)[number], end = '') => <a href={siteUrl(h.site, '/')} className={`l-w l-w-${h.site}`}>{h.word}{end}</a>;

  const ticker = [
    ...moving.map((p) => <a key={p.id} href={hrefFor(p, divisions)}>{p.title}: {STATUS_LABEL[p.status].toLowerCase()}</a>),
    ...casting.productions.flatMap((p) => p.roles.map((r) => <a key={r.id} href={p.url}>Casting {r.title.toLowerCase()} for {p.name}</a>)),
    ...openings.slice(0, 4).map((o) => <a key={o.id} href={`/join/${o.id}`}>Hiring: {o.title}</a>),
  ];

  // Who Northem is, for search engines and AI answers. Real names only; Northem
  // is not a registered company, so no legal name or company type.
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteUrl('landing', '/')}#org`,
    name: 'Northem',
    url: siteUrl('landing', '/'),
    logo: siteUrl('landing', '/brand/northem/northem-icon-512.png'),
    description: c.description,
    location: { '@type': 'Place', name: 'Larvik, Norway' },
    subOrganization: HOUSES.map((h) => ({ '@type': 'Organization', name: h.site === 'prod' || h.site === 'dev' ? `Northem ${h.name}` : h.name, url: siteUrl(h.site, '/'), description: h.line })),
    owns: TOOLS.filter((t) => t.url).map((t) => ({ '@type': 'SoftwareApplication', name: t.name, url: t.url, description: t.line, applicationCategory: 'MultimediaApplication' })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, '\\u003c') }} />
      <section className="l-hero nm-wrap">
        <Kinetic className="l-h1" lines={[
          <>Northem makes</>,
          <>{word(HOUSES[0]!)} and {word(HOUSES[1]!, '.')}</>,
          <>Next: {word(HOUSES[2]!)} and</>,
          <>{word(HOUSES[3]!, '.')}</>,
        ]} />
        <div className="l-hero-foot k-fade">
          <p className="l-lede">Two houses up and running, two being set up, all from Larvik. Tell us what you&rsquo;re making and we&rsquo;ll send it to the right people.</p>
          <p className="x-cta" style={{ margin: 0 }}>
            <a className="x-btn" href="#start">Start something</a>
            <a className="x-more" href="/work">See the work</a>
          </p>
        </div>
        <dl className="l-now k-fade">
          <div><dt>In motion</dt><dd>{moving.length}</dd><span>{moving.length === 1 ? 'project' : 'projects'} in the works</span></div>
          <div><dt>Casting</dt><dd>{roles}</dd><span>open {roles === 1 ? 'role' : 'roles'} at <a href={casting.casting_url}>casting</a></span></div>
          {openings.length
            ? <div><dt>Hiring</dt><dd>{openings.length}</dd><span><a href="/join">crew and jobs</a></span></div>
            : <div><dt>In the credits</dt><dd>{people.length}</dd><span><a href="/people">people so far</a></span></div>}
        </dl>
      </section>

      <Ticker label="Happening now" className="l-tk" items={ticker} />

      <section className="l-doors" aria-label="The four houses">
        {HOUSES.map((h) => {
          const d = divisions.find((x) => x.slug === h.slug);
          const recent = d ? projects.filter((p) => p.division_id === d.id).slice(0, 3) : [];
          return (
            <article key={h.site} className={`l-door l-door-${h.site}`} data-reveal>
              <a href={siteUrl(h.site, '/')} className="l-door-name">
                <span>{h.site === 'prod' || h.site === 'dev' ? <small>Northem </small> : null}{h.name}</span>
                <i aria-hidden>→</i>
              </a>
              <p className="l-door-line">{h.line}</p>
              <p className="l-door-recent">
                {recent.length ? recent.map((p) => <a key={p.id} href={hrefFor(p, divisions)}>{p.title}</a>) : <span>{siteUrl(h.site, '/').replace('https://', '')}</span>}
                {h.site === 'prod' && roles ? <a href={casting.casting_url} className="l-door-hot">Casting now ({roles})</a> : null}
              </p>
            </article>
          );
        })}
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="tools">
        <div className="x-head">
          <h2 id="tools" className="x-h2" data-reveal>We build<br />our own tools.</h2>
          <a href="/pro" className="x-more">What Northem Pro covers</a>
        </div>
        <ul className="ti" data-stagger>
          {TOOLS.map((t) => (
            <li key={t.slug}>
              {t.url
                ? <a href={t.url}><strong>{t.name}</strong><span>{t.line}</span><small>{t.url.replace('https://', '')} ↗</small></a>
                : <div className="ti-soon"><strong>{t.name}</strong><span>{t.line}</span><small>soon</small></div>}
            </li>
          ))}
        </ul>
      </section>

      {projects.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="work">
          <div className="x-head"><h2 id="work" className="x-h2" data-reveal>Recent work</h2><a href="/work" className="x-more">All of it</a></div>
          <Mosaic projects={projects.slice(0, 7)} divisions={divisions} site="landing" />
        </section>
      ) : null}


      {people.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="people">
          <div className="x-head"><h2 id="people" className="x-h2" data-reveal>In the credits</h2><a href="/people" className="x-more">Everyone</a></div>
          <ul className="credit-list l-credits" data-stagger>
            {people.slice(0, 18).map((p) => (
              <li key={p.id}><a href={`/people/${p.slug}`}>{p.name}</a>{p.known_for ? <span>{p.known_for}</span> : null}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {pods.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="pod">
          <div className="x-head"><h2 id="pod" className="x-h2" data-reveal>The podcast</h2><a href="/podcast" className="x-more">Every episode</a></div>
          <PodcastList items={pods} showProject />
        </section>
      ) : null}

      <section id="start" className="nm-wrap x-sec x-split" aria-labelledby="start-h">
        <div>
          <h2 id="start-h" className="x-h2 l-start-h" data-reveal>Got something?</h2>
          <ul className="l-asks" data-stagger>
            {ASKS.map((a) => <li key={a.t}><a href={a.href}>{a.t}</a></li>)}
          </ul>
        </div>
        <div className="l-form">
          <h3>Or just write</h3>
          <SiteForm action={submitForm} form={c.form.form} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
        </div>
      </section>
    </>
  );
}
