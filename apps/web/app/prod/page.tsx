import { getDivisions, listOpenings, listPeople, listProjects } from '@northem/core/queries';
import { getCasting } from '@northem/core/casting';
import { env, siteUrl } from '@northem/core/env';
import { KIND_LABEL } from '@northem/core/format';
import { OpeningList, projectHref } from '@northem/ui/public';
import { Poster } from '@northem/ui/poster';
import { Grain } from '@northem/ui/micro';
import { SiteForm } from '@northem/ui/forms';
import { submitForm } from '@/actions';
import { SITE_CONFIG } from '@/sites';
import { CastingBoard, Kinetic, Ticker } from '@/bits';

export const revalidate = 60;

const PITCH = [
  ['No script needed.', 'An idea is enough. Who is it about, and what happens to them?'],
  ['Say it plainly.', 'A few honest lines beat a polished deck.'],
  ['A person reads it.', 'Someone who makes films here, every time.'],
];

export default async function ProdHome() {
  const [divisions, projects, people, openings, casting] = await Promise.all([
    getDivisions(), listProjects('productions', 12), listPeople(), listOpenings('productions'), getCasting(),
  ]);
  const c = SITE_CONFIG.prod;
  const lead = projects.find((p) => p.cover_url);
  const roles = casting.productions.flatMap((p) => p.roles.map((r) => ({ p, r })));
  return (
    <>
      <section className="p-hero">
        <Grain opacity={0.12} />
        <div className="nm-wrap p-hero-in">
          <Kinetic className="p-h1" lines={[<>Short films</>, <em key="e">from Larvik.</em>]} />
          <div className="p-hero-foot k-fade">
            <p className="p-lede">A zombie apocalypse in Larvik, a glimmer of light in midwinter, the end of the world for two. We make narrative shorts, and we’ve made one documentary. Bring us the next story, or come and be in it.</p>
            <p className="x-cta" style={{ margin: 0 }}>
              <a className="x-btn" href="/contact">Pitch us a story</a>
              <a className="x-more" href="#casting">{roles.length ? `We’re casting ${roles.length} ${roles.length === 1 ? 'role' : 'roles'}` : 'Casting'}</a>
            </p>
          </div>
        </div>
      </section>

      <Ticker label="Now casting" className="p-tk" items={roles.map(({ p, r }) => <a key={r.id} href={p.url}>Now casting: {r.title} <i>in {p.name}</i></a>)} />

      {lead ? (
        <a className="p-still" href={`/p/${lead.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lead.cover_url!} alt="" />
          <span className="nm-wrap"><strong>{lead.title}</strong>{lead.year ? `, ${lead.year}` : ''}</span>
        </a>
      ) : null}

      <section className="x-sec" aria-labelledby="films">
        <div className="nm-wrap x-head"><h2 id="films" className="x-h2" data-reveal>Films</h2><a href="/work" className="x-more">All films</a></div>
        <div className="p-strip">
          <ul data-stagger>
            {projects.map((p) => (
              <li key={p.id}>
                <a href={projectHref(p, divisions, 'prod')}>
                  <Poster title={p.title} seed={p.id} kind={p.kind} src={p.poster_url} year={p.year} />
                  <strong>{p.title}</strong>
                  <small>{KIND_LABEL[p.kind]}{p.year ? `, ${p.year}` : ''}</small>
                  {p.logline ? <em>{p.logline}</em> : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="casting" className="p-casting x-sec-in" aria-labelledby="casting-h">
        <div className="nm-wrap">
          <div className="x-head">
            <h2 id="casting-h" className="x-h2" data-reveal>{roles.length ? 'We’re casting.' : 'Casting'}</h2>
            <p className="x-cta" style={{ margin: 0 }}>
              <a className="x-btn p-btn-ink" href={casting.apply_url}>Make a casting profile</a>
              <a className="x-more p-more-ink" href={casting.casting_url}>Everything we’re casting</a>
            </p>
          </div>
          <p className="p-casting-sub">Apply once, add self-tapes, and you’re on file for every role we cast. It all runs on <a href={casting.casting_url}>our casting app</a>.</p>
          <CastingBoard feed={casting} />
        </div>
      </section>

      {openings.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="crew-calls">
          <div className="x-head"><h2 id="crew-calls" className="x-h2" data-reveal>Crew calls</h2><a href="/join" className="x-more">Jobs and open applications</a></div>
          <OpeningList openings={openings} />
        </section>
      ) : null}

      {people.length ? (
        <section className="nm-wrap x-sec" aria-labelledby="crew">
          <div className="x-head"><h2 id="crew" className="x-h2" data-reveal>Cast and crew</h2><a href="/people" className="x-more">Everyone</a></div>
          <ul className="credit-list p-credits" data-stagger>
            {people.slice(0, 15).map((p) => <li key={p.id}><a href={`/people/${p.slug}`}>{p.name}</a>{p.known_for ? <span>{p.known_for}</span> : null}</li>)}
          </ul>
        </section>
      ) : null}

      <a className="p-sstv" href={env.sstvUrl} aria-label="Spoke Society TV, our action-sports channel">
        <span className="nm-wrap p-sstv-in">
          <span className="p-sstv-badge">SSTV</span>
          <span className="p-sstv-text">
            <small>Our channel on YouTube</small>
            <strong>Spoke Society TV</strong>
            <span>Mountain bikes, skis and snowboards. A lot less sitting still than our films.</span>
          </span>
          <span className="p-sstv-go">Watch →</span>
        </span>
      </a>

      <section className="nm-wrap x-sec" aria-labelledby="family">
        <h2 id="family" className="p-kicker">More from Northem</h2>
        <ul className="p-family" data-stagger>
          <li><a href={env.sstvUrl}><b>Spoke Society TV</b><span>Our YouTube channel for mountain bikes, skis and snowboards.</span></a></li>
          <li><a href={siteUrl('specprod', '/')}><b>Specprod</b><span>Ropes, drones and bad weather. Being set up.</span></a></li>
          <li><a href={siteUrl('so', '/')}><b>SoNorthem</b><span>Series for the phone. Being set up.</span></a></li>
          <li><a href="https://screenplaystudio.fun"><b>Screenplay Studio</b><span>Our own app for scripts, breakdowns and call sheets. Free to use.</span></a></li>
        </ul>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="rules">
        <h2 id="rules" className="p-kicker">Pitching, in three lines</h2>
        <ul className="bigsay p-rules" data-stagger>{PITCH.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ul>
      </section>

      <section className="nm-wrap x-sec x-split p-pitch" aria-labelledby="pitch">
        <div>
          <h2 id="pitch" className="x-h2" data-reveal>Pitch us<br /><em>a story.</em></h2>
          <p className="x-lede" style={{ marginTop: 20 }}>{c.form.intro}</p>
        </div>
        <SiteForm action={submitForm} form={c.form.form} division={c.division} fields={c.form.fields} submitLabel={c.form.submit} successTitle={c.form.success} />
      </section>
    </>
  );
}
