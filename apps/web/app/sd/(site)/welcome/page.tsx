import type { Metadata } from 'next';
import Link from 'next/link';
import { DEMO_FILMS, DEMO_SHOTS } from '@/shots/demo';
import { publicFilms, publicStats, stillUrl } from '@/shots/data';
import { SD_URL, jsonLd } from '@/shots/seo';
import { INT_EXT, LIGHT_KEY, LIGHT_QUALITY, LIGHT_SOURCE, TIME_OF_DAY, label } from '@/shots/vocab';

export const revalidate = 600;

export const metadata: Metadata = {
  title: { absolute: 'Stillroom: film stills and how they were shot' },
  description: 'A reference library of film stills with the camera, lens, light and framing behind each one. Search, collect, and send mood boards to Cinderra.',
  alternates: { canonical: '/welcome' },
  openGraph: { title: 'Stillroom: film stills and how they were shot', description: 'A free reference library of film stills with the camera, lens, light and framing behind each one.', url: '/welcome' },
  keywords: ['film stills', 'shot reference', 'cinematography reference', 'mood board', 'frame grabs', 'lighting reference', 'lens reference', 'shot library'],
};

const FEATURES: [string, string][] = [
  ['Search by how it was shot', 'Filter by focal length, lens type, shot size, angle, movement, light quality and direction, time of day and colour. Free-text search covers the film, the DP, camera, lens, location and notes.'],
  ['The facts behind each frame', 'Every still can carry its camera, lens, aperture, shutter, stock and aspect ratio, the palette, and a note on how the shot was actually done.'],
  ['Notes and marks on the frame', 'Box the key light, pin the practical, write why the shot works. Notes are private unless you share them with everyone who sees the still.'],
  ['Grab frames from any video', 'Open a file in almost any format, step through it frame by frame, and pick stills from a contact sheet that marks every cut. Nothing is uploaded until you choose.'],
  ['Collections you can share', 'Sort stills into collections for a project. Share one with a link, download it as a ZIP with the details, print a contact sheet, or send it to Cinderra as a mood board.'],
  ['Open to anyone', 'Anyone can add a film and send a pack of stills. A Northem reviewer checks each pack for clean frames and correct details before it joins the public library.'],
  ['Free, with one Northem account', 'Stillroom costs nothing and nothing is held back. It signs in with your Northem account, the same one as the portal, Screenplay Studio, Graphite and Cinderra.'],
  ['Private when you need it', 'Keep work-in-progress stills and your own films private, or share them only with your company. Private films skip review.'],
  ['Fast to work in', 'Keyboard through stills, drop whole folders of grabs, paste from the clipboard. Repeats are skipped and failed uploads retry.'],
];

const FAQ: [string, string][] = [
  ['Is Stillroom really free?', 'Yes. Searching, collections, notes, the frame generator and sending packs are all free. You need a Northem account, which is also free.'],
  ['Where do the stills come from?', 'From the people who add them. The first films in the library are Northem’s own; anyone with an account can send more. Every pack for a public film is checked by a Northem reviewer before anyone else sees it.'],
  ['Can I use the stills in my own mood boards and decks?', 'Yes, as reference for study and planning, with the film credited. The stills belong to the people who made the films, so don’t publish them as your own work.'],
  ['What formats can I upload?', 'Stills in JPEG, PNG, WebP, TIFF, DPX, EXR, PSD, TGA and most other image formats. For video, almost any file (MP4, MOV, MKV, AVI, ProRes, MXF and more), and you pick the frames. YouTube links sometimes work too, but YouTube often blocks them, so a file is the safe way.'],
  ['I made a film and want it in Stillroom (or out of it).', 'Add it yourself and send a pack, and say in the note that you worked on it. To have stills removed, see the copyright page.'],
  ['Does it work with Cinderra and the other Northem apps?', 'Yes. One Northem account signs you in everywhere, and you can send any selection of stills to a Cinderra board in one step.'],
];

const STEPS: [string, string][] = [
  ['Find the film', 'Search the library, or add the film with its year, credits and camera package.'],
  ['Send a pack', 'Drop in stills or a folder of grabs, or pick frames from a video. Fill in what they share once, and say where they come from.'],
  ['Review, then everyone', 'A Northem reviewer approves the pack and it joins the public library, searchable by everyone.'],
];

export default async function Welcome() {
  const [films, stats] = await Promise.all([publicFilms().catch(() => []), publicStats().catch(() => null)]);
  // The real library once there is enough of it; drawn demo stills before that.
  const real = films.filter((f) => f.cover).slice(0, 9);
  const wall = real.length >= 6 ? real.map((f) => ({ id: f.id, src: stillUrl(f.cover!), w: 16, h: 9 })) : DEMO_SHOTS.slice(0, 9).map((x) => ({ id: x.id, src: x.storage_path, w: x.width ?? 16, h: x.height ?? 9 }));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Stillroom', url: SD_URL, applicationCategory: 'MultimediaApplication', operatingSystem: 'Any (web browser)',
      description: 'A free reference library of film stills with the camera, lens, light and framing behind each one.', offers: { '@type': 'Offer', price: '0', priceCurrency: 'NOK' },
      publisher: { '@type': 'Organization', name: 'Northem', url: 'https://northem.group' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const s = DEMO_SHOTS[1]!;
  const film = DEMO_FILMS.find((f) => f.id === s.film_id);
  const light = [label(LIGHT_KEY, s.light_key), label(LIGHT_QUALITY, s.light_quality), label(LIGHT_SOURCE, s.light_source)].filter(Boolean).join(', ');
  const time = [label(TIME_OF_DAY, s.time_of_day), label(INT_EXT, s.int_ext)].filter(Boolean).join(', ');
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <section className="hero">
        <div className="hero-copy">
          <h1>Film stills, and how each one was shot.</h1>
          <p className="lead">Stillroom is a free, open reference library for cinematographers, directors and everyone who plans pictures. Search by lens, light and framing, keep what works in collections, send a batch to Cinderra as a mood board, and add the films you know.</p>
          <div className="row">
            <Link href="/signup" className="btn btn-primary">Create a Northem account</Link>
            <Link href="/login" className="btn">Sign in</Link>
          </div>
          <p className="dim small">Free to use. Already have a Northem account? It works here. <Link href="/explore">Browse the films</Link> first if you like.</p>
          {stats && stats.stills > 0 ? (
            <div className="stats">
              <div><b>{stats.stills.toLocaleString('en')}</b><span>reviewed stills</span></div>
              <div><b>{stats.films.toLocaleString('en')}</b><span>{stats.films === 1 ? 'film' : 'films'}</span></div>
              {stats.people ? <div><b>{stats.people.toLocaleString('en')}</b><span>{stats.people === 1 ? 'contributor' : 'contributors'}</span></div> : null}
            </div>
          ) : null}
        </div>
        <div className="hero-wall" aria-hidden>
          {wall.map((x) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={x.id} src={x.src} alt="" style={{ aspectRatio: `${x.w} / ${x.h}` }} />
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

      <section className="faq">
        <h2>Questions</h2>
        <dl>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</dl>
      </section>

      <section className="cta">
        <h2>Start using Stillroom</h2>
        <p className="dim">It’s free. Make a Northem account, or sign in with the one you have.</p>
        <div className="row"><Link href="/signup" className="btn btn-primary">Get started</Link><Link href="/login" className="btn">Sign in</Link></div>
      </section>
    </main>
  );
}
