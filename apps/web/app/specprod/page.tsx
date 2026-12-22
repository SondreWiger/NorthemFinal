import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { siteUrl } from '@northem/core/env';
import { OpeningList, ProjectGrid } from '@northem/ui/public';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { Kinetic } from '@/bits';

export const revalidate = 3600;

const CREW = [
  ['Air', 'Drone pilots.'],
  ['Ropes', 'Camera operators who work on a rope.'],
  ['Care', 'People with medical training.'],
];

const NOW = [
  ['Now', 'Building the team, one person at a time.'],
  ['Not yet', 'No finished shoots, so there is no showreel to show you.'],
  ['You', 'Got a hard shot coming up? Tell us early. We’ll say straight out if it’s one for us.'],
];

// Real daylight today, north to south, from the sun's declination. Polar night shows as 0 h.
const SPOTS = [
  { name: 'Longyearbyen', lat: 78.22 },
  { name: 'Tromsø', lat: 69.65 },
  { name: 'Lofoten', lat: 68.23 },
  { name: 'Larvik', lat: 59.05 },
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
          <p className="s-lede">For the shots that need ropes, drones and people who know bad weather. Specprod is new: we’re putting the crew together now, starting slow.</p>
          <p className="x-cta" style={{ margin: 0 }}>
            <a className="x-btn" href="/contact">Ask about a shoot</a>
            <a className="x-more" href="/join">Join the crew</a>
          </p>
        </div>
      </section>

      <section className="s-light nm-wrap" aria-labelledby="light">
        <h2 id="light" className="s-tag">Daylight today</h2>
        <ul data-stagger>
          {SPOTS.map((s) => <li key={s.name}><b>{daylight(s.lat)}</b><span>{s.name}</span></li>)}
        </ul>
        <p className="s-note">How long the sun is up decides the shooting day. Home is Larvik.</p>
      </section>

      {lead ? (
        <a className="s-still" href={`/p/${lead.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.cover_url!} alt="" />
          <span className="nm-wrap"><strong>{lead.title}</strong>{lead.year ? `, ${lead.year}` : ''}</span>
        </a>
      ) : null}

      <section className="nm-wrap x-sec" aria-labelledby="who">
        <h2 id="who" className="x-h2" data-reveal>Who’s in so far</h2>
        <ul className="s-envs" data-stagger>
          {CREW.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
          <li className="s-you"><a href="/join"><b>You?</b><span>If you’re good somewhere cameras struggle, we want to hear from you.</span></a></li>
        </ul>
      </section>

      {projects.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="work">
          <div className="x-head"><h2 id="work" className="x-h2" data-reveal>Field work</h2><a href="/work" className="x-more">All of it</a></div>
          <ProjectGrid projects={projects} divisions={divisions} site="specprod" variant="frames" />
        </section>
      ) : null}

      <section className="s-stop x-sec-in" aria-labelledby="now">
        <div className="nm-wrap">
          <h2 id="now" className="x-h2" data-reveal>Starting slow.</h2>
          <ol className="s-stops" data-stagger>{NOW.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
        </div>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="crew">
        <div className="x-head"><h2 id="crew" className="x-h2" data-reveal>Join the crew</h2><a href="/join" className="x-more">Open application</a></div>
        {openings.length ? <OpeningList openings={openings} /> : <p className="x-lede">No listed jobs right now. Send an open application and tell us what you do.</p>}
        <p className="s-note" style={{ marginTop: 24 }}>Specprod is part of Northem, next to <a href={siteUrl('prod', '/')}>Northem Productions</a>.</p>
      </section>

      <section className="nm-wrap x-sec x-split" aria-labelledby="book">
        <div>
          <h2 id="book" className="x-h2" data-reveal>Tell us where it gets hard.</h2>
          <p className="x-lede" style={{ marginTop: 20 }}>{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
