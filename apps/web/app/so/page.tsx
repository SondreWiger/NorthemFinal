import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';

export const revalidate = 60;

const FORMATS = [
  ['Daily series', 'One place or one person, a short episode every day for a month. People come back to see what happened next.'],
  ['Behind the scenes', 'The making of something, cut for the phone while it is still being made.'],
  ['Creator collaborations', 'We pair a brand with someone people already follow, and let them sound like themselves.'],
  ['Explainers', 'One question, under a minute, answered by someone who actually knows.'],
];

const HOW = [
  ['Planned like television', 'Every series starts with a format, a schedule and an idea of where it ends.'],
  ['Shot by film people', 'The crews come from Northem Productions, so the pictures and the sound hold up.'],
  ['Cut for each platform', 'Vertical, captioned and edited for how each app is watched, not one cut posted everywhere.'],
  ['Measured honestly', 'We report what worked and what did not, and change the next episode because of it.'],
];

export default async function SoHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('sonorthem', 8), listOpenings('sonorthem')]);
  const c = SITE_CONFIG.so;
  return (
    <>
      <section className="h-hero nm-wrap">
        <h1>Series people follow on their phones.</h1>
        <p className="h-lede">SoNorthem plans social series the way television plans a season, then shoots them with a film crew and cuts them for the feed. Northern stories, posted often, made to be watched to the end.</p>
        <p className="h-cta">
          <a className="nm-btn nm-btn-primary" href="/contact">Start a series</a>
          <a className="h-link" href="/work">See the work</a>
        </p>
      </section>

      {projects.length ? (
        <section className="nm-wrap h-section so-first" aria-labelledby="work">
          <div className="h-head"><h2 id="work" className="h-h2">Recent series</h2><a href="/work" className="h-link">All of it</a></div>
          <ProjectGrid projects={projects} divisions={divisions} site="so" />
        </section>
      ) : null}

      <section className="nm-wrap h-section" aria-labelledby="formats">
        <h2 id="formats" className="h-h2">Formats we make</h2>
        <dl className="h-rows">{FORMATS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section className="nm-wrap h-section" aria-labelledby="how">
        <h2 id="how" className="h-h2">How we work</h2>
        <dl className="h-rows">{HOW.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      {openings.length ? (
        <section className="nm-wrap h-section" aria-labelledby="creators">
          <h2 id="creators" className="h-h2">Creators and editors wanted</h2>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      <section className="nm-wrap h-section h-split" aria-labelledby="start">
        <div>
          <h2 id="start" className="h-h2">{c.form.title}</h2>
          <p className="h-sub">{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
