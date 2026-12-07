import type { Metadata } from 'next';
import Link from 'next/link';
import { DEMO_FILMS, DEMO_SHOTS } from '@/shots/demo';
import { INT_EXT, LIGHT_KEY, LIGHT_QUALITY, LIGHT_SOURCE, TIME_OF_DAY, label } from '@/shots/vocab';

export const metadata: Metadata = {
  title: { absolute: 'Stillroom: film stills and how they were shot' },
  description: 'A reference library of film stills with the camera, lens, light and framing behind each one. Search, collect, and send mood boards to Cinderra.',
  alternates: { canonical: '/welcome' },
};

const FEATURES: [string, string][] = [
  ['Search by how it was shot', 'Filter by focal length, lens type, shot size, angle, movement, light quality and direction, time of day and colour. Free-text search covers the film, the DP, camera, lens, location and notes.'],
  ['The facts behind each frame', 'Every still can carry its camera, lens, aperture, shutter, stock and aspect ratio, the palette, and a note on how the shot was actually done.'],
  ['Built by the people who use it', 'Anyone can add a film and send a pack of up to 100 stills for it. A Northem reviewer checks each pack for clean frames and correct details before it joins the public library.'],
  ['Collections', 'Sort stills into collections that are private, shared with your company, or open to everyone. Keep your own films and work stills private if you like; private films skip review.'],
  ['Send to Cinderra', 'Select stills anywhere in the library and send them to a Cinderra board as a laid-out mood board, in one step.'],
  ['Free, with one Northem account', 'Stillroom costs nothing and nothing is held back. It signs in with your Northem account, the same one as the portal, Screenplay Studio, Graphite and Cinderra.'],
];

const STEPS: [string, string][] = [
  ['Find the film', 'Search the library, or add the film with its year, credits and camera package.'],
  ['Send a pack', 'Drop in up to 100 stills, fill in what they share once, and say where they come from.'],
  ['Review, then everyone', 'A Northem reviewer approves the pack and it joins the public library, searchable by everyone.'],
];

export default function Welcome() {
  const wall = DEMO_SHOTS.slice(0, 9);
  const s = DEMO_SHOTS[1]!;
  const film = DEMO_FILMS.find((f) => f.id === s.film_id);
  const light = [label(LIGHT_KEY, s.light_key), label(LIGHT_QUALITY, s.light_quality), label(LIGHT_SOURCE, s.light_source)].filter(Boolean).join(', ');
  const time = [label(TIME_OF_DAY, s.time_of_day), label(INT_EXT, s.int_ext)].filter(Boolean).join(', ');
  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <h1>Film stills, and how each one was shot.</h1>
          <p className="lead">Stillroom is a free, open reference library for cinematographers, directors and everyone who plans pictures. Search by lens, light and framing, keep what works in collections, send a batch to Cinderra as a mood board, and add the films you know.</p>
          <div className="row">
            <Link href="/signup" className="btn btn-primary">Create a Northem account</Link>
            <Link href="/login" className="btn">Sign in</Link>
          </div>
          <p className="dim small">Free to use. Already have a Northem account? It works here.</p>
        </div>
        <div className="hero-wall" aria-hidden>
          {wall.map((x) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={x.id} src={x.storage_path} alt="" style={{ aspectRatio: `${x.width} / ${x.height}` }} />
          ))}
        </div>
      </section>

      <section className="band">
        <div className="example">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.storage_path} alt="" />
          <div className="example-side">
            <span className="label">Example still</span>
            <b>{s.scene}</b>
            <dl className="kv">
              <dt>Camera</dt><dd>{s.camera ?? film?.camera ?? '—'}</dd>
              <dt>Lens</dt><dd>{s.lens ?? '—'}</dd>
              <dt>Focal / stop</dt><dd className="tech">{s.focal_mm ? `${Number(s.focal_mm)}mm` : '—'} · {s.aperture ?? '—'}</dd>
              <dt>Light</dt><dd>{light || '—'}</dd>
              <dt>Time</dt><dd>{time || '—'}</dd>
            </dl>
            <div className="pal">{s.palette.map((c) => <i key={c} style={{ background: c }} />)}</div>
            <p className="dim small">The demo stills on this page are drawn, not taken from real films.</p>
          </div>
        </div>
      </section>

      <section className="features">
        {FEATURES.map(([t, d]) => <div key={t}><h3>{t}</h3><p>{d}</p></div>)}
      </section>

      <section className="steps">
        <h2>How it works</h2>
        <ol>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
      </section>

      <section className="cta">
        <h2>Start using Stillroom</h2>
        <p className="dim">It’s free. Make a Northem account, or sign in with the one you have.</p>
        <div className="row"><Link href="/signup" className="btn btn-primary">Get started</Link><Link href="/login" className="btn">Sign in</Link></div>
      </section>
    </main>
  );
}
