import { siteUrl } from '@northem/core/env';
import { Kinetic, Ticker } from '@/bits';
import { SSTV, getSstvVideos, subscribeUrl } from '@/sstv';

export const revalidate = 1800;

// Each sport keeps its own colour across the page (tiles, rules, footer marks).
const CHANNELS = [
  { n: '01', key: 'mtb', name: 'MTB', line: 'Downhill, enduro, dirt jumps and the odd staircase in town.', what: ['Downhill', 'Enduro', 'Jumps', 'Street'] },
  { n: '02', key: 'ski', name: 'Ski', line: 'Steep lines, park laps and powder days we waited all winter for.', what: ['Big mountain', 'Park', 'Backcountry', 'Night laps'] },
  { n: '03', key: 'board', name: 'Snowboard', line: 'Rails, kickers, pow and a few ideas that should have stayed ideas.', what: ['Park', 'Pow', 'Rails', 'Splitboard'] },
];

const RULES = [
  ['Helmet on or camera off.', 'No helmet, no shot. Nobody argues with this one twice.'],
  ['Scout it, then send it.', 'Walk the line, check the landing, then go as fast as it allows.'],
  ['Show the crash.', 'If it went wrong it goes in the edit. Slams are part of the sport.'],
  ['One more run.', 'The last run of the day is usually the one in the thumbnail.'],
  ['Film it like a film.', 'Real cameras, real sound, a real edit. Same crew as our films.'],
];

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/Oslo' });
};

export default async function SstvHome() {
  const videos = await getSstvVideos(6);
  const sub = subscribeUrl();
  const pitch = siteUrl('prod', '/contact');
  return (
    <>
      <Ticker label="Spoke Society TV" className="v-tk" items={[
        'Spoke Society TV', 'MTB', 'Ski', 'Snowboard', 'Full speed', 'Real crashes', 'New edits on YouTube', 'A Northem Productions channel',
      ].map((t) => <span key={t}>{t}</span>)} />

      <section className="v-hero" aria-label="Spoke Society TV">
        <div className="v-speed" aria-hidden="true" />
        <div className="v-wrap v-hero-in">
          <p className="v-mono v-hero-tag"><span>CH.01 MTB</span><span>CH.02 Ski</span><span>CH.03 Snowboard</span></p>
          <Kinetic className="v-h1" lines={[<>Spoke</>, <>Society</>, <span key="tv" className="v-tv">TV<i aria-hidden="true">▶</i></span>]} />
          <div className="v-hero-foot k-fade">
            <p className="v-lede">Mountain bikes, skis and snowboards at full speed. Big stunts, proper crashes and the fun in between, filmed by the crew behind <a href={siteUrl('prod', '/')}>Northem Productions</a>.</p>
            <p className="v-cta">
              {sub ? <a className="v-btn" href={sub}>Subscribe on YouTube</a> : <a className="v-btn" href="#videos">Watch the latest</a>}
              <a className="v-more" href="#ride">Ride with us</a>
            </p>
          </div>
        </div>
      </section>

      <section id="videos" className="v-wrap v-sec" aria-labelledby="videos-h">
        <div className="v-head-row">
          <h2 id="videos-h" className="v-h2" data-reveal>Latest<br />drops</h2>
          {SSTV.youtubeUrl ? <a className="v-more" href={SSTV.youtubeUrl}>Everything on YouTube</a> : null}
        </div>
        {videos.length ? (
          <ol className="v-grid" data-stagger>
            {videos.map((v, i) => (
              <li key={v.id} className={i === 0 ? 'v-lead' : undefined}>
                <a href={v.url}>
                  <span className="v-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={v.thumb} alt="" loading={i < 3 ? 'eager' : 'lazy'} />
                    <span className="v-no">{String(i + 1).padStart(2, '0')}</span>
                  </span>
                  <strong>{v.title}</strong>
                  <small className="v-mono">{fmtDate(v.published)}</small>
                </a>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p className="v-placeholder-note v-mono">Placeholder: videos load here by themselves once the YouTube channel is connected.</p>
            <ol className="v-grid v-grid-empty" data-stagger>
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className={i === 0 ? 'v-lead' : undefined}>
                  <div>
                    <span className="v-thumb v-thumb-empty" data-sport={CHANNELS[i % 3]!.key}>
                      <span className="v-no">{String(i + 1).padStart(2, '0')}</span>
                      <span className="v-slot">{CHANNELS[i % 3]!.name}</span>
                    </span>
                    <strong>Video {String(i + 1).padStart(2, '0')}: placeholder</strong>
                    <small className="v-mono">Waiting for the channel</small>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      <section id="channels" className="v-sec" aria-labelledby="channels-h">
        <div className="v-wrap"><h2 id="channels-h" className="v-kicker v-mono">Three sports, one channel</h2></div>
        <ul className="v-sports" data-stagger>
          {CHANNELS.map((c) => (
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

      <section id="rules" className="v-wrap v-sec v-split" aria-labelledby="rules-h">
        <div>
          <h2 id="rules-h" className="v-h2" data-reveal>House<br />rules</h2>
          <p className="v-lede" style={{ marginTop: 20 }}>Five of them. Everyone on the hill knows them by the second day.</p>
        </div>
        <ol className="v-rules" data-stagger>
          {RULES.map(([t, d], i) => (
            <li key={t}><span className="v-mono">1.{i + 1}</span><b>{t}</b><p>{d}</p></li>
          ))}
        </ol>
      </section>

      <section id="ride" className="v-wrap v-sec" aria-labelledby="ride-h">
        <h2 id="ride-h" className="v-h2" data-reveal>Ride<br />with us</h2>
        <ul className="v-doors" data-stagger>
          <li><a href={pitch}><span className="v-mono">Riders</span><b>Got a line we should film?</b><p>Send a clip and where it is. If it scares us a little, we bring the cameras.</p><i aria-hidden="true">→</i></a></li>
          <li><a href={pitch}><span className="v-mono">Brands</span><b>Put your gear in the edit.</b><p>Bikes, skis, boards, kit. We film it where it gets used hardest.</p><i aria-hidden="true">→</i></a></li>
          <li><a href={siteUrl('prod', '/join')}><span className="v-mono">Crew</span><b>Shoot or cut with us.</b><p>Camera ops who can ski or ride, editors who like it fast.</p><i aria-hidden="true">→</i></a></li>
        </ul>
      </section>

      <section id="subscribe" className="v-sub" aria-labelledby="sub-h">
        <div className="v-wrap">
          <h2 id="sub-h" className="v-sub-h">Subscribe.</h2>
          <div className="v-sub-foot">
            <p>New edits from the trail, the park and the backcountry. Turn the bell on if you want them first.</p>
            {sub
              ? <a className="v-btn v-btn-ink" href={sub}>Subscribe on YouTube</a>
              : <span className="v-btn v-btn-ink" aria-disabled="true">Channel link coming</span>}
          </div>
        </div>
      </section>
    </>
  );
}
