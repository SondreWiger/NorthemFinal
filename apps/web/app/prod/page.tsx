import { getDivisions, listOpenings, listPeople, listProjects } from '@northem/core/queries';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { env } from '@northem/core/env';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';

export const revalidate = 60;

const BELIEFS = [
  ['No narrator', 'If someone has to explain the person on screen, we filmed them wrong. We let people speak for themselves.'],
  ['Stay longer', 'The useful part usually starts after everyone thinks we are done, so we plan the days with room for it.'],
  ['Keep the mistakes', 'A shaky frame of something true is worth more to us than a clean frame of something staged.'],
];

const DAY = [
  ['Before sunrise', 'Call time. Coffee in the van, kit checks, nobody says much.'],
  ['First light', 'We start rolling on the walk in, before people remember the camera is there.'],
  ['Midday', 'One interview, one light, one chair. Then lunch with the camera off.'],
  ['Afternoon', 'Hands, windows, small things. In winter the light is gone by three.'],
  ['Evening', 'We watch everything we shot and plan the next day around what we found.'],
];

export default async function ProdHome() {
  const [divisions, projects, people, openings] = await Promise.all([getDivisions(), listProjects('productions', 9), listPeople(), listOpenings('productions')]);
  const c = SITE_CONFIG.prod;
  const lead = projects.find((p) => p.cover_url);
  return (
    <>
      <section className="p-hero nm-wrap">
        <h1>The parts of people nobody films.</h1>
        <p className="p-lede">Documentaries, short films and commercials about people at four in the morning, fishermen selling their boats and towns with forty people left. Small crews, real people, no narrator.</p>
        <p className="p-cta">
          <a className="nm-btn nm-btn-primary" href="/contact">Pitch us a story</a>
          <a className="p-link" href="/work">Watch the films</a>
        </p>
      </section>

      {lead ? (
        <a className="p-still" href={`/p/${lead.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.cover_url!} alt="" />
          <span className="nm-wrap"><strong>{lead.title}</strong>{lead.year ? `, ${lead.year}` : ''}</span>
        </a>
      ) : null}

      <section className="nm-wrap p-section" aria-labelledby="films">
        <div className="p-head"><h2 id="films" className="p-h2">Films</h2><a href="/work" className="p-link">All films</a></div>
        <ProjectGrid projects={projects} divisions={divisions} site="prod" />
      </section>

      <section className="nm-wrap p-section p-beliefs" aria-labelledby="how">
        <h2 id="how" className="p-h2">How we work</h2>
        <dl>
          {BELIEFS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
      </section>

      <section className="nm-wrap p-section p-day" aria-labelledby="day">
        <h2 id="day" className="p-h2">A shoot day</h2>
        <dl>
          {DAY.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
        </dl>
      </section>

      {people.length ? (
        <section className="nm-wrap p-section" aria-labelledby="crew">
          <div className="p-head"><h2 id="crew" className="p-h2">Cast and crew</h2><a href="/people" className="p-link">Everyone</a></div>
          <ul className="credit-list">
            {people.slice(0, 15).map((p) => <li key={p.id}><a href={`/people/${p.slug}`}>{p.name}</a>{p.known_for ? <span>{p.known_for}</span> : null}</li>)}
          </ul>
        </section>
      ) : null}

      <section className="nm-wrap p-section" aria-labelledby="casting">
        <h2 id="casting" className="p-h2">Casting and open calls</h2>
        <p className="p-sub">Actors apply once through our casting page. You get a profile you can keep up to date, add self-tapes to and use for every role we cast.</p>
        <p className="p-cta"><a className="nm-btn nm-btn-primary" href={`${env.castingUrl}/apply`}>Apply here</a><a className="p-link" href={`${env.castingUrl}/casting`}>See what we are casting</a></p>
        <div style={{ marginTop: 40 }}><OpeningList openings={openings} /></div>
      </section>

      <section className="nm-wrap p-section p-pitch" aria-labelledby="pitch">
        <div>
          <h2 id="pitch" className="p-h2">{c.form.title}</h2>
          <p className="p-sub">{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
