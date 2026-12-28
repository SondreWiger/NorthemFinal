import Image from 'next/image';
import { siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Kinetic } from '@/bits';
import { FJORD_DEB, FJORD_LINE, FJORD_LINUX, FJORD_MAC, FJORD_RELEASES, FJORD_URL, FJORD_WINDOWS, fjordVersion } from '@/fjord';
import { TOOLS } from '@/tools';
import { Board } from './board';
import { Draw } from './draw';
import { Looks } from './looks';
import { Overlay } from './overlay';
import { Study } from './study';

export const revalidate = 3600;

// This page is about what Fjord does that other browsers don't, by letting
// people try it. The demos copy the released Mac version, so check the app's
// assets/changelog.json before changing what one of them can do.
const link = (slug: string, name: string) => { const url = TOOLS.find((t) => t.slug === slug)?.url; return url ? <a href={url}>{name}</a> : name; };
const ALSO: [name: string, text: React.ReactNode][] = [
  ['Codes from your own mail', 'A site asks for a sign-in code, and Fjord finds it in Gmail or Zoho Mail and copies it. If the code came from someone else, it warns you. Off until you turn it on.'],
  ['Translation that stays home', 'Pages turn into your language where they stand. The Mac version does it on your own computer, so the text isn’t sent anywhere.'],
  ['Who’s following you', 'Fjord stops ads and known trackers, then lists the companies that tried and what they were after.'],
  ['Tell me when it changes', 'Point at a price, a stock label or any part of a page. Fjord keeps looking and tells you.'],
  ['Take a site apart', 'See the fonts, colours and tools behind any website, or restyle it and have it stay that way.'],
  ['Friends with our other apps', <>Send pages, notes and tab groups to {link('graphite', 'Graphite')} or {link('cinderra', 'Cinderra')}. Off until you turn it on, and nothing goes before you press Send.</>],
];

// What each system has and lacks. Written by hand: check it against the apps
// before a release, and keep it honest.
interface System { id: string; name: string; stage: string; about: string; needs: string; lacks: string[]; files: [label: string, url: string][]; steps: React.ReactNode[]; after: string }
const SYSTEMS: System[] = [
  {
    id: 'mac', name: 'Mac', stage: 'Furthest along', about: 'Everything on this page is in it.', needs: 'macOS 26 or newer, Apple silicon or Intel',
    lacks: ['Passkeys', 'Some extensions; it tells you which', 'YouTube’s own ads still play'],
    files: [['Download for Mac', FJORD_MAC]],
    steps: ['Drag Fjord to Applications and open it.', 'macOS says it can’t verify Fjord, because Apple hasn’t checked it. Click Done, not Move to Trash.', 'In System Settings, open Privacy & Security, scroll down and click Open Anyway.'],
    after: 'Updates itself.',
  },
  {
    id: 'windows', name: 'Windows', stage: 'Most of it is there', about: 'Barely tried on real PCs yet, so you’d be one of the first.', needs: '64-bit Windows',
    lacks: ['Pages, notes and video in the overlay', 'Page translation and asking about a page', 'Highlights in PDFs', 'Calendar on the start page', 'Your own modules', 'Extension buttons and older extensions', 'Bringing over passwords from Chrome'],
    files: [['Download for Windows', FJORD_WINDOWS]],
    steps: ['Open Fjord-Setup.exe.', 'Windows may warn you, because the installer isn’t signed yet. Click More info, then Run anyway.', 'If there’s no such button, Windows has blocked it. Leave your security on and wait for a signed version.'],
    after: 'Updates itself.',
  },
  {
    id: 'linux', name: 'Linux', stage: 'The newest one', about: 'It has the tab board, highlighter, themes, passwords and profiles. It hasn’t been run on a real Linux PC yet.', needs: 'a 64-bit Intel or AMD processor. The .deb is for Ubuntu 24.04, Debian 13 or newer',
    lacks: ['The overlay, sound mixer and mini player', 'Extensions', 'Page translation and asking about pages', 'Start page widgets', 'Letting Claude control it', 'Bringing things over from other browsers', 'Netflix probably won’t play'],
    files: [['Download .deb', FJORD_DEB], ['Download .tar.gz', FJORD_LINUX]],
    steps: ['On Ubuntu or Debian, open the .deb and install it.', 'On Fedora, Arch and others, unpack the .tar.gz and run ./install.sh in a terminal. It says so if something is missing.'],
    after: 'Updates itself. If you have 0.46, download it once more first.',
  },
];

export default async function FjordPage() {
  const version = await fjordVersion();
  const ld = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Fjord', url: FJORD_URL, description: FJORD_LINE,
    applicationCategory: 'BrowserApplication', operatingSystem: 'macOS 26 or newer, Windows, Linux', downloadUrl: `${FJORD_URL}/#install`,
    ...(version ? { softwareVersion: version } : {}), author: { '@type': 'Organization', name: 'Northem Development', url: siteUrl('dev', '/') },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />

      <section className="fj-hero">
        <Image src="/fjord/evening.webp" alt="" fill priority sizes="100vw" className="fj-hero-pic" />
        <header className="fj-head">
          <a href={siteUrl('dev', '/')} className="fj-by"><NorthemMark className="fj-mark" /><span>Northem Development</span></a>
          <nav aria-label="Main"><a href="#try">Try it</a><a href="#themes">Themes</a><a href="#install">Download</a></nav>
        </header>
        <div className="fj-hero-foot">
          <div className="fj-name"><Kinetic className="fj-h1" lines={['Fjord']} /><a className="fj-tag" href="#install">Beta</a></div>
          <div className="fj-hero-side k-fade">
            <p>A browser with a start page you can draw on, like this one. It’s in beta, so expect rough edges.</p>
            <b>Download the beta</b>
            <div className="fj-pick">{SYSTEMS.map((o) => <a key={o.id} className="x-btn" href={o.files.length > 1 ? `#${o.id}` : o.files[0]![1]}>{o.name}</a>)}</div>
            <small><a href="#install">What works on which system</a></small>
          </div>
        </div>
        <Draw />
      </section>

      <section id="try" className="fj-demo" aria-labelledby="over">
        <div className="nm-wrap fj-say">
          <h2 id="over" className="x-h2" data-reveal>It comes along into your game</h2>
          <p className="x-lede">Three keys put your notes, your chat and the volume of everything on top of any app. Keep the notes there and go on playing.</p>
        </div>
        <Overlay />
      </section>

      <section className="fj-demo" aria-labelledby="board">
        <div className="nm-wrap fj-say">
          <h2 id="board" className="x-h2" data-reveal>Your tabs, on a wall</h2>
          <p className="x-lede">Lay your open tabs out on a board, stick notes between them, and run a string from one to the next.</p>
        </div>
        <div className="nm-wrap"><Board /></div>
      </section>

      <section className="fj-demo" aria-labelledby="study">
        <div className="nm-wrap fj-say">
          <h2 id="study" className="x-h2" data-reveal>Read with a marker in your hand</h2>
          <p className="x-lede">What you mark stays marked, also in PDFs, and lands in a note. Fjord writes the source for you. Click a sentence, or select a few words.</p>
        </div>
        <div className="nm-wrap"><Study /></div>
      </section>

      <section id="themes" className="fj-band" aria-labelledby="themes-h">
        <div className="nm-wrap">
          <h2 id="themes-h" className="x-h2" data-reveal>Pick a colour.<br />This page will too.</h2>
          <p className="x-lede fj-under">These are the eight themes in Fjord. Make your own, share it as a file, or give each profile a different one.</p>
          <Looks />
          <figure className="fj-shot" data-reveal>
            <Image src="/fjord/themes.webp" alt="Fjord’s settings in the red Boathouse theme, with all eight themes to choose from" width={1760} height={1152} sizes="(max-width: 1240px) 100vw, 1200px" />
          </figure>
        </div>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="also">
        <h2 id="also" className="x-h2" data-reveal>Also in there</h2>
        <dl className="fj-also">{ALSO.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section id="install" className="fj-beta" aria-labelledby="install-h">
        <div className="nm-wrap">
          <h2 id="install-h" data-reveal>It’s a beta</h2>
          <p className="fj-beta-say">Things will break, look odd or go missing, on every system. Don’t make it your only browser yet, and <a href={siteUrl('dev', '/contact')}>tell us</a> what went wrong.</p>
          <div className="fj-systems">
            {SYSTEMS.map((o) => (
              <article key={o.id} id={o.id}>
                <h3>{o.name}</h3>
                <p className="fj-stage-name">{o.stage}</p>
                <p className="fj-about">{o.about}</p>
                <div className="fj-get">{o.files.map(([label, url]) => <a key={url} className="x-btn" href={url}>{label}</a>)}</div>
                <p className="fj-needs">{o.id === 'mac' && version ? `Version ${version}. ` : ''}Needs {o.needs}.</p>
                <h4>Not there yet</h4>
                <ul>{o.lacks.map((l) => <li key={l}>{l}</li>)}</ul>
                <h4>Getting it open</h4>
                <ol>{o.steps.map((l, i) => <li key={i}>{l}</li>)}</ol>
                <p className="fj-needs">{o.after}</p>
              </article>
            ))}
          </div>
          <p className="fj-fine"><a href={FJORD_RELEASES}>What’s new in each version</a></p>
          <p className="fj-fine">The game, the board and the text on this page are small copies of the Mac version. Nothing you do in them is saved or sent.</p>
        </div>
      </section>
    </>
  );
}
