import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';

export const revalidate = 60;

const PLACES = [
  ['Cold', 'Batteries kept warm, lenses that do not fog, and a plan for how long anyone stands still outside.'],
  ['Weather', 'Rigs that are anchored, crews who read a forecast like a script, and a day held in reserve.'],
  ['Height', 'Rope access camera work with guides on the call sheet, and kit light enough to carry up.'],
  ['Water', 'Boat and shoreline work with a safety boat and people trained for cold water.'],
  ['Air', 'Drone work with certified pilots, planned for wind, not for a calm day.'],
];

const SAFETY = [
  ['Recon', 'We scout the place or find someone local who knows it, before we give you a price.'],
  ['Plan', 'A written risk assessment, a rescue plan and clear reasons to stop, agreed before anything is packed.'],
  ['Crew', 'Guides, medics and pilots are part of the budget, not something we add if there is money left.'],
  ['Calling it', 'Anyone on the crew can stop the shoot. Nobody argues, and we try again the next day.'],
];

export default async function SpecHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('specprod', 6), listOpenings('specprod')]);
  const c = SITE_CONFIG.specprod;
  const lead = projects.find((p) => p.cover_url);
  return (
    <>
      <section className="h-hero nm-wrap">
        <h1>Cameras in places that are not built for them.</h1>
        <p className="h-lede">Specprod is the part of Northem that takes on storms, glaciers, heights and deep cold. We plan the shoot, rig it, keep the crew safe and come home with the footage.</p>
        <p className="h-cta">
          <a className="nm-btn nm-btn-primary" href="/contact">Book a shoot</a>
          <a className="h-link" href="/work">See field work</a>
        </p>
      </section>

      {lead ? (
        <a className="s-still" href={`/p/${lead.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.cover_url!} alt="" />
          <span className="nm-wrap"><strong>{lead.title}</strong>{lead.year ? `, ${lead.year}` : ''}</span>
        </a>
      ) : null}

      <section className="nm-wrap h-section" aria-labelledby="places">
        <h2 id="places" className="h-h2">Where we work</h2>
        <dl className="h-rows">{PLACES.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      {projects.length ? (
        <section className="nm-wrap h-section" aria-labelledby="work">
          <div className="h-head"><h2 id="work" className="h-h2">Field work</h2><a href="/work" className="h-link">All of it</a></div>
          <ProjectGrid projects={projects} divisions={divisions} site="specprod" />
        </section>
      ) : null}

      <section className="nm-wrap h-section" aria-labelledby="safety">
        <h2 id="safety" className="h-h2">Safety comes before the shot</h2>
        <dl className="h-rows">{SAFETY.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      {openings.length ? (
        <section className="nm-wrap h-section" aria-labelledby="crew">
          <h2 id="crew" className="h-h2">Join a field crew</h2>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      <section className="nm-wrap h-section h-split" aria-labelledby="book">
        <div>
          <h2 id="book" className="h-h2">{c.form.title}</h2>
          <p className="h-sub">{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
