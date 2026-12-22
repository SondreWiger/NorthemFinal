import { getDivisions, listOpenings, listProjects } from '@northem/core/queries';
import { siteUrl } from '@northem/core/env';
import { KIND_LABEL, STATUS_LABEL } from '@northem/core/format';
import { OpeningList, projectHref } from '@northem/ui/public';
import { Poster } from '@northem/ui/poster';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { Kinetic } from '@/bits';

export const revalidate = 60;

const FORMATS = [
  ['Daily series', 'One place or one person, an episode a day. People come back to see what happens.'],
  ['Behind the scenes', 'The making of something, cut for the phone while it’s still being made.'],
  ['Creator collabs', 'A brand plus someone people already follow, sounding like themselves.'],
  ['Explainers', 'One question. Under a minute. Answered by someone who actually knows.'],
];

const HOW = [
  ['Planned like TV', 'A format, a schedule and an ending before anyone films.'],
  ['Shot by film people', 'The people behind Northem Productions, so picture and sound hold up.'],
  ['Cut per platform', 'Vertical, captioned and edited for each app.'],
  ['Measured honestly', 'What worked, what didn’t, and what the next episode changes.'],
];

export default async function SoHome() {
  const [divisions, projects, openings] = await Promise.all([getDivisions(), listProjects('sonorthem', 8), listOpenings('sonorthem')]);
  const c = SITE_CONFIG.so;
  return (
    <>
      <section className="so-hero nm-wrap">
        <div>
          <Kinetic className="so-h1" lines={[<>Made for</>, <>the thumb.</>, <span key="w" className="so-w">Warming up.</span>]} />
          <div className="k-fade">
            <p className="so-lede">SoNorthem is where Northem will make series for phones. We’re still setting it up and nothing is out yet, so it’s a good time to bring an idea.</p>
            <p className="x-cta">
              <a className="x-btn" href="/contact">Pitch a format</a>
              {projects.length ? <a className="x-more" href="#series">See the series</a> : <a className="x-more" href="#formats">Formats to steal</a>}
            </p>
          </div>
        </div>
        <div className="so-phones k-fade" aria-hidden>
          {projects.length ? null : FORMATS.slice(0, 3).map(([t], i) => (
            <span key={t} className={`so-phone so-phone-f so-phone-${i}`} style={{ ['--r' as string]: `${[-8, 3, 11][i]}deg`, ['--x' as string]: `${i * 27}%` }}><b>{t}</b></span>
          ))}
          {projects.slice(0, 3).map((p, i) => (
            <span key={p.id} className="so-phone" style={{ ['--r' as string]: `${[-8, 3, 11][i]}deg`, ['--x' as string]: `${i * 34}%` }}>
              <Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url} year={p.year} />
            </span>
          ))}
        </div>
      </section>

      {projects.length ? (
        <section id="series" className="x-sec" aria-labelledby="work">
          <div className="nm-wrap x-head"><h2 id="work" className="x-h2" data-reveal>Series</h2><a href="/work" className="x-more">All of it</a></div>
          <ul className="so-reel" data-stagger>
            {projects.map((p) => (
              <li key={p.id}>
                <a href={projectHref(p, divisions, 'so')}>
                  <span className="so-frame"><Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url} year={p.year} /></span>
                  <strong>{p.title}</strong>
                  <small>{KIND_LABEL[p.kind]}{['released', 'live'].includes(p.status) ? '' : ` · ${STATUS_LABEL[p.status]}`}</small>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="formats" className="nm-wrap x-sec" aria-labelledby="formats-h">
        <h2 id="formats-h" className="x-h2" data-reveal>Formats to steal</h2>
        <ul className="so-blocks" data-stagger>{FORMATS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="how">
        <h2 id="how" className="x-h2" data-reveal>The plan</h2>
        <ul className="bigsay so-say" data-stagger>{HOW.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
        <p className="so-family">Want to see what we’ve already made? That’s over at <a href={siteUrl('prod', '/')}>Northem Productions</a>.</p>
      </section>

      {openings.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="creators">
          <div className="x-head"><h2 id="creators" className="x-h2" data-reveal>Creators and editors wanted</h2><a href="/join" className="x-more">Open application</a></div>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      <section className="nm-wrap x-sec x-split" aria-labelledby="start">
        <div>
          <h2 id="start" className="x-h2" data-reveal>Got a format?<br /><span className="so-w">Pitch it.</span></h2>
          <p className="x-lede" style={{ marginTop: 20 }}>{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
