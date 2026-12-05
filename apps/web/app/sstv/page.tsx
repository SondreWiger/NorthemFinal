import { getRoster, listProjects } from '@northem/core/queries';
import { Kinetic, Ticker } from '@/bits';
import { SPORTS, getSstvVideos, subscribeUrl } from '@/sstv';
import { CrewList, EditList, RiderGrid, SubscribeSlab, VideoGrid } from '@/sstv-ui';

export const revalidate = 600;

const METHOD = [
  ['Scout first.', 'Every line is walked or ridden before it is filmed, and the landing, run-out and plan B are agreed on the spot.'],
  ['The rider calls it.', 'A feature is hit when the rider says it is ready. Nobody gets pushed for a shot.'],
  ['Few cameras, good angles.', 'A follow cam, a fixed angle on the feature and sound when it matters.'],
  ['Cut by the film crew.', 'The edit is done by the same people who make Northem Productions films.'],
];

export default async function SstvHome() {
  const [videos, projects, roster] = await Promise.all([getSstvVideos(6), listProjects('sstv', 6), getRoster('sstv')]);
  const riders = roster.filter((m) => m.rider);
  const crew = roster.filter((m) => !m.rider);
  const sub = subscribeUrl();
  const tick = [...riders.map((m) => m.person.name), ...projects.map((p) => p.title)];
  return (
    <>
      <Ticker label="Spoke Society TV" className="v-tk" items={(tick.length ? tick : ['MTB', 'Ski', 'Snowboard', 'Spoke Society TV'])
        .map((t, i) => <span key={`${t}${i}`}>{t}</span>)} />

      <section className="v-hero" aria-label="Spoke Society TV">
        <div className="v-speed" aria-hidden="true" />
        <div className="v-wrap v-hero-in">
          <p className="v-mono v-hero-tag"><span>01 MTB</span><span>02 Ski</span><span>03 Snowboard</span></p>
          <Kinetic className="v-h1" lines={[<>Spoke</>, <>Society</>, <span key="tv" className="v-tv">TV</span>]} />
          <div className="v-hero-foot k-fade">
            <p className="v-lede">Mountain biking, skiing and snowboarding, filmed properly. A YouTube channel from Northem Productions.</p>
            <p className="v-cta">
              {sub ? <a className="v-btn" href={sub}>Subscribe on YouTube</a> : <a className="v-btn" href="/videos">Watch</a>}
              <a className="v-more" href="/riders">The riders</a>
            </p>
          </div>
        </div>
      </section>

      <section className="v-wrap v-sec" aria-labelledby="videos-h">
        <div className="v-head-row">
          <h2 id="videos-h" className="v-h2" data-reveal>Videos</h2>
          <a className="v-more" href="/videos">All videos</a>
        </div>
        <VideoGrid videos={videos} />
      </section>

      {riders.length ? (
        <section className="v-wrap v-sec" aria-labelledby="riders-h">
          <div className="v-head-row">
            <h2 id="riders-h" className="v-h2" data-reveal>Riders</h2>
            <a className="v-more" href="/riders">All {riders.length} riders</a>
          </div>
          <RiderGrid riders={riders.slice(0, 8)} />
        </section>
      ) : null}

      <section className="v-sec" aria-labelledby="sports-h">
        <div className="v-wrap"><h2 id="sports-h" className="v-kicker v-mono">Three sports</h2></div>
        <ul className="v-sports" data-stagger>
          {SPORTS.map((c) => (
            <li key={c.key} data-sport={c.key}>
              <div className="v-wrap v-sport">
                <span className="v-sport-n">{c.n}</span>
                <div>
                  <h3 className="v-sport-name">{c.name}</h3>
                  <p>{c.line}</p>
                  <ul className="v-pills">{c.what.map((w) => <li key={w}>{w}</li>)}</ul>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {projects.length ? (
        <section className="v-wrap v-sec" aria-labelledby="edits-h">
          <div className="v-head-row">
            <h2 id="edits-h" className="v-h2" data-reveal>Edits</h2>
            <a className="v-more" href="/videos#edits">All edits and series</a>
          </div>
          <EditList projects={projects} />
        </section>
      ) : null}

      <section className="v-wrap v-sec v-split" aria-labelledby="method-h">
        <div>
          <h2 id="method-h" className="v-h2" data-reveal>How we<br />film</h2>
          {crew.length ? <p className="v-lede" style={{ marginTop: 20 }}><a href="/crew">Meet the crew</a></p> : null}
        </div>
        <ol className="v-rules" data-stagger>
          {METHOD.map(([t, d], i) => <li key={t}><span className="v-mono">1.{i + 1}</span><b>{t}</b><p>{d}</p></li>)}
        </ol>
      </section>

      {crew.length ? (
        <section className="v-wrap v-sec" aria-labelledby="crew-h">
          <div className="v-head-row">
            <h2 id="crew-h" className="v-h2" data-reveal>Crew</h2>
            <a className="v-more" href="/crew">Everyone behind the camera</a>
          </div>
          <CrewList crew={crew.slice(0, 6)} />
        </section>
      ) : null}

      <section className="v-wrap v-sec" aria-labelledby="ride-h">
        <div className="v-head-row">
          <h2 id="ride-h" className="v-h2" data-reveal>Ride<br />with us</h2>
          <a className="v-more" href="/ride">Get in touch</a>
        </div>
        <ul className="v-doors" data-stagger>
          <li><a href="/ride"><span className="v-mono">Riders</span><b>Have a line we should film?</b><p>Send clips and tell us where it is.</p><i aria-hidden="true">→</i></a></li>
          <li><a href="/ride"><span className="v-mono">Brands</span><b>Work with the channel.</b><p>Bikes, skis, boards and kit, used and filmed where they belong.</p><i aria-hidden="true">→</i></a></li>
          <li><a href="/ride"><span className="v-mono">Crew</span><b>Film or edit with us.</b><p>Camera operators who ride or ski, and editors who cut action.</p><i aria-hidden="true">→</i></a></li>
        </ul>
      </section>

      <SubscribeSlab url={sub} />
    </>
  );
}
