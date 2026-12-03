import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { siteUrl } from '@northem/core/env';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { Kinetic } from '@/bits';

export const revalidate = 3600;

const PLACES = [
  ['Cold', 'Warm batteries, lenses that don’t fog, and a hard limit on how long anyone stands still.'],
  ['Weather', 'Anchored rigs, crews who read a forecast like a script, and a spare day in the plan.'],
  ['Height', 'Rope-access camera work. Guides on the call sheet. Kit light enough to carry up.'],
  ['Water', 'Boat and shoreline work with a safety boat and people trained for cold water.'],
  ['Air', 'Certified drone pilots, planned for wind, not for a calm day.'],
];

const STOPS = [
  ['Recon', 'We scout it, or find a local who knows it, before we quote.'],
  ['Plan', 'Written risk assessment, rescue plan and stop rules, agreed before anything is packed.'],
  ['Crew', 'Guides, medics and pilots are in the budget from line one.'],
  ['Calling it', 'Anyone on the crew can stop the shoot. Nobody argues. We go again tomorrow.'],
];

// Real daylight today at places we work, from the sun's declination. Polar night shows as 0 h.
const SPOTS = [
  { name: 'Longyearbyen', lat: 78.22 },
  { name: 'Tromsø', lat: 69.65 },
  { name: 'Lofoten', lat: 68.23 },
  { name: 'Oslo', lat: 59.91 },
];
function daylight(lat: number, now = new Date()) {
  const doy = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5);
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (doy - 81)) * (Math.PI / 180);
  const x = -Math.tan(lat * (Math.PI / 180)) * Math.tan(decl);
  const h = x <= -1 ? 24 : x >= 1 ? 0 : (2 * Math.acos(x) * 180) / Math.PI / 15;
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return mm === 60 ? `${hh + 1}h 00m` : `${hh}h ${String(mm).padStart(2, '0')}m`;
}

export default async function SpecHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('specprod', 6), listOpenings('specprod')]);
  const c = SITE_CONFIG.specprod;
  const lead = projects.find((p) => p.cover_url);
  return (
    <>
      <div className="s-hazard" aria-hidden />
      <section className="s-hero nm-wrap">
        <Kinetic className="s-h1" lines={[<>Cameras</>, <>where cameras</>, <span key="b" className="s-break">break.</span>]} />
        <div className="s-hero-side k-fade">
          <p className="s-lede">Storms, glaciers, ridges, open sea, minus thirty. Specprod plans the shot, rigs it, keeps the crew alive and comes home with the footage.</p>
          <p className="x-cta" style={{ margin: 0 }}>
            <a className="x-btn" href="/contact">Book a shoot</a>
            <a className="x-more" href="/work">Field work</a>
          </p>
        </div>
      </section>

      <section className="s-light nm-wrap" aria-labelledby="light">
        <h2 id="light" className="s-tag">Daylight today</h2>
        <ul data-stagger>
          {SPOTS.map((s) => <li key={s.name}><b>{daylight(s.lat)}</b><span>{s.name}</span></li>)}
        </ul>
        <p className="s-note">Every plan starts here. In winter the north gives you none, so we shoot blue hour, moonlight and headlamps.</p>
      </section>

      {lead ? (
        <a className="s-still" href={`/p/${lead.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.cover_url!} alt="" />
          <span className="nm-wrap"><strong>{lead.title}</strong>{lead.year ? `, ${lead.year}` : ''}</span>
        </a>
      ) : null}

      <section className="nm-wrap x-sec" aria-labelledby="places">
        <h2 id="places" className="x-h2" data-reveal>Where we work</h2>
        <ul className="s-envs" data-stagger>
          {PLACES.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
        </ul>
      </section>

      {projects.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="work">
          <div className="x-head"><h2 id="work" className="x-h2" data-reveal>Field work</h2><a href="/work" className="x-more">All of it</a></div>
          <ProjectGrid projects={projects} divisions={divisions} site="specprod" variant="frames" />
        </section>
      ) : null}

      <section className="s-stop x-sec-in" aria-labelledby="safety">
        <div className="nm-wrap">
          <h2 id="safety" className="x-h2" data-reveal>Safety beats the shot.<br />Every time.</h2>
          <ol className="s-stops" data-stagger>{STOPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
        </div>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="crew">
        <div className="x-head"><h2 id="crew" className="x-h2" data-reveal>Join a field crew</h2><a href="/join" className="x-more">Open application</a></div>
        <OpeningList openings={openings} />
        <p className="s-note" style={{ marginTop: 24 }}>The stories usually come from <a href={siteUrl('prod', '/')}>Northem Productions</a>. The rigs get planned in <a href="https://screenplaystudio.fun">Screenplay Studio</a>.</p>
      </section>

      <section className="nm-wrap x-sec x-split" aria-labelledby="book">
        <div>
          <h2 id="book" className="x-h2" data-reveal>Tell us where it gets hard.</h2>
          <p className="x-lede" style={{ marginTop: 20 }}>We’ll tell you straight if it can be done, what it takes, and how everyone gets home.</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
