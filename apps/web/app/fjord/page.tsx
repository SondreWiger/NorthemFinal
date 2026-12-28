import Image from 'next/image';
import { siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Kinetic } from '@/bits';
import { FJORD_DOWNLOAD, FJORD_LINE, FJORD_RELEASES, FJORD_URL, fjordVersion } from '@/fjord';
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
  ['Translation that stays home', 'Pages turn into your language where they stand. Your Mac does it, so the text isn’t sent anywhere.'],
  ['Who’s following you', 'Fjord stops ads and known trackers, then lists the companies that tried and what they were after.'],
  ['Tell me when it changes', 'Point at a price, a stock label or any part of a page. Fjord keeps looking and tells you.'],
  ['Take a site apart', 'See the fonts, colours and tools behind any website, or restyle it and have it stay that way.'],
  ['Friends with our other apps', <>Send pages, notes and tab groups to {link('graphite', 'Graphite')} or {link('cinderra', 'Cinderra')}. Off until you turn it on, and nothing goes before you press Send.</>],
];

const NOT_YET = [
  ['It’s Mac only', 'And it needs macOS 26 or newer. Apple silicon and Intel both work.'],
  ['YouTube’s own ads still play', 'They come from the same place as the videos. Ads on most other sites are stopped.'],
  ['No passkeys', 'Passwords work and can be saved in the Mac’s keychain.'],
  ['Some extensions won’t run', 'You can add ones made for Chrome, Firefox or Safari. Fjord tells you first if something in one won’t work.'],
];

export default async function FjordPage() {
  const version = await fjordVersion();
  const ld = {
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Fjord', url: FJORD_URL, description: FJORD_LINE,
    applicationCategory: 'BrowserApplication', operatingSystem: 'macOS 26 or newer', downloadUrl: FJORD_DOWNLOAD,
    ...(version ? { softwareVersion: version } : {}), author: { '@type': 'Organization', name: 'Northem Development', url: siteUrl('dev', '/') },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />

      <section className="fj-hero">
        <Image src="/fjord/evening.webp" alt="" fill priority sizes="100vw" className="fj-hero-pic" />
        <header className="fj-head">
          <a href={siteUrl('dev', '/')} className="fj-by"><NorthemMark className="fj-mark" /><span>Northem Development</span></a>
          <nav aria-label="Main"><a href="#try">Try it</a><a href="#themes">Themes</a><a href="#install">Install</a></nav>
        </header>
        <div className="fj-hero-foot">
          <Kinetic className="fj-h1" lines={['Fjord']} />
          <div className="fj-hero-side k-fade">
            <p>A browser for the Mac, with a start page you can draw on. So is this one.</p>
            <a className="x-btn" href={FJORD_DOWNLOAD}>Download for Mac</a>
            <small>{version ? `Version ${version}. ` : ''}Needs macOS 26.</small>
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

      <section className="nm-wrap x-sec x-split" aria-labelledby="not">
        <h2 id="not" className="x-h2" data-reveal>What it can’t do yet</h2>
        <dl className="fj-not">{NOT_YET.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section id="install" className="nm-wrap x-sec" aria-labelledby="install-h">
        <div className="x-head">
          <h2 id="install-h" className="x-h2" data-reveal>Getting it open</h2>
          <a className="x-more" href={FJORD_RELEASES}>What’s new in each version</a>
        </div>
        <ol className="fj-steps">
          <li><strong>Drag Fjord to Applications</strong><p>Then open it from there.</p></li>
          <li><strong>macOS says it can’t verify Fjord. Click Done.</strong><p>It says so because Apple hasn’t checked the app. Don’t click Move to Trash.</p></li>
          <li><strong>Open System Settings, then Privacy &amp; Security</strong><p>Scroll down, click Open Anyway next to Fjord, and confirm.</p></li>
        </ol>
        <p className="fj-plain">You only do this once. After that Fjord updates itself when you quit it, and you can turn that off in Settings.</p>
        <p className="x-cta"><a className="x-btn" href={FJORD_DOWNLOAD}>Download for Mac</a></p>
        <p className="fj-plain fj-fine">The game, the board and the text on this page are small copies, made for trying things out. Nothing you do in them is saved or sent.</p>
      </section>
    </>
  );
}
