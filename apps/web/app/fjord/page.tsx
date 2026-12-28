import Image from 'next/image';
import { siteUrl } from '@northem/core/env';
import { NorthemMark } from '@northem/ui/micro';
import { Kinetic } from '@/bits';
import { FJORD_DOWNLOAD, FJORD_LINE, FJORD_RELEASES, FJORD_URL, fjordVersion } from '@/fjord';
import { TOOLS } from '@/tools';
import { Looks } from './looks';

export const revalidate = 3600;

// Every line here is something the released Mac version does. Check
// assets/changelog.json in the Fjord source before adding one.
const DOES: { group: string; rows: [keys: string, name: string, text: string][] }[] = [
  {
    group: 'Every day',
    rows: [
      ['⌘L', 'One bar for everything', 'Addresses, searches, open tabs, history, notes and commands. Type 150cm>f to convert it.'],
      ['⇧⌘S', 'Two pages, side by side', 'Split the window and keep both in view.'],
      ['⇧⌘D', 'The drawer', 'Put a tab away for later. Nothing runs while it’s in there.'],
      ['⌥⌘T', 'Read it in your language', 'Translates the page where it stands. Your Mac does the work, so the text isn’t sent anywhere.'],
    ],
  },
  {
    group: 'Reading and studying',
    rows: [
      ['⇧⌘H', 'Highlight a page', 'The marks are there when you come back, and in a note with a link to the spot. PDFs too.'],
      ['⇧⌘C', 'Cite it', 'Writes the page out as a source in APA, MLA, Chicago, Harvard, IEEE or BibTeX.'],
      ['⇧⌘L', 'Read later', 'Saves the article and its pictures on your Mac, so it opens without internet.'],
      ['⌥⌘N', 'Notes', 'Headings, checklists, tables, pictures and code, next to the page you’re on.'],
    ],
  },
  {
    group: 'Making websites',
    rows: [
      ['⌥⌘B', 'Take a site apart', 'What it’s built with, its fonts, colours, speed and files, and who it talks to.'],
      ['⌥⌘O', 'Phone and tablet at once', 'The same page at several screen sizes. Follow a link in one and they all go.'],
      ['⌥⌘V', 'What’s running?', 'Lists the local servers on your Mac, with their port and folder.'],
      ['⌥⌘Y', 'Restyle any site', 'Point at something and change its colour, size or font. Fjord remembers it.'],
    ],
  },
  {
    group: 'In a game',
    rows: [
      ['⌃⌘M', 'The overlay', 'Your notes, a page or a video on top of the game, and the volume of what’s playing.'],
    ],
  },
];

const SPEED = [
  ['Loading the page', '146 ms', '303 ms'],
  ['Memory with six tabs', '398 MB', '752 MB'],
  ['From launch to a loaded page', '770 ms', '791 ms'],
];

// Fjord's own connections to our other apps, off until switched on (0.44.0).
const CONNECTED = [
  ['graphite', '@graphite', 'Send a page with your highlights, a note, your sources or a whole tab group. Then find your Graphite pages from the bar.'],
  ['cinderra', '@cinderra', 'Send pages, pictures, clips and drawings to a board. A tab board goes over with its strings.'],
].flatMap(([slug, key, text]) => TOOLS.filter((t) => t.slug === slug && t.url).map((t) => ({ name: t.name, url: t.url!, key: key!, text: text! })));

const NOT_YET = [
  ['It’s Mac only', 'And it needs macOS 26 or newer. Apple silicon and Intel both work.'],
  ['Apple hasn’t checked it', 'So macOS warns you the first time you open it. The steps are below.'],
  ['YouTube’s own ads still play', 'They come from the same place as the videos. Ads on most other sites are stopped.'],
  ['No passkeys', 'Passwords work and can be saved in the Mac’s keychain.'],
  ['Some extensions won’t run', 'You can add ones made for Chrome, Firefox or Safari. Fjord tells you first if something in one won’t work.'],
];

const KEY_NAMES: Record<string, string> = { '⌘': 'Command', '⇧': 'Shift', '⌥': 'Option', '⌃': 'Control' };

function Keys({ keys }: { keys: string }) {
  const all = [...keys];
  return (
    <span className="fj-keys">
      <span className="nm-sr">{all.map((k) => KEY_NAMES[k] ?? k).join(' ')}</span>
      {all.map((k) => <kbd key={k} aria-hidden>{k}</kbd>)}
    </span>
  );
}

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
          <nav aria-label="Main"><a href="#does">What it does</a><a href="#themes">Themes</a><a href="#install">Install</a></nav>
        </header>
        <div className="fj-hero-foot">
          <Kinetic className="fj-h1" lines={['Fjord']} />
          <div className="fj-hero-side k-fade">
            <p>A small, fast web browser for the Mac.</p>
            <a className="x-btn" href={FJORD_DOWNLOAD}>Download for Mac</a>
            <small>{version ? `Version ${version}, ` : ''}10 MB. Needs macOS 26.</small>
          </div>
        </div>
      </section>

      <section className="nm-wrap x-sec x-split" aria-labelledby="small">
        <div>
          <h2 id="small" className="x-h2" data-reveal>Ten megabytes.<br />That’s it.</h2>
          <p className="x-lede fj-gap">Your Mac already has a good web engine. Fjord uses that one instead of bringing its own, and the rest is written in Rust.</p>
        </div>
        <div className="fj-speed">
          <table>
            <caption className="nm-sr">Fjord and Chrome on the same page</caption>
            <thead><tr><td /><th scope="col">Fjord</th><th scope="col">Chrome</th></tr></thead>
            <tbody>{SPEED.map(([what, a, b]) => <tr key={what}><th scope="row">{what}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
          </table>
          <p>We measured this on 26 December 2026 on one Mac, with an early version and a long test page stored on the same machine. Launch is the median of five. Real sites will vary.</p>
        </div>
      </section>

      <section id="does" className="nm-wrap x-sec" aria-labelledby="does-h">
        <h2 id="does-h" className="x-h2" data-reveal>What the keys do</h2>
        <p className="x-lede fj-under">Everything is in the menus as well, and you can change any shortcut or switch off what you don’t use.</p>
        {DOES.map((g) => (
          <div className="fj-group" key={g.group}>
            <h3>{g.group}</h3>
            <ul>
              {g.rows.map(([keys, name, text]) => (
                <li key={name}><Keys keys={keys} /><div><strong>{name}</strong><p>{text}</p></div></li>
              ))}
            </ul>
          </div>
        ))}
        <figure className="fj-shot fj-shot-wide" data-reveal>
          <Image src="/fjord/breakdown.webp" alt="Website Breakdown in Fjord: what a site is built with, its colours, layout, speed and files" width={1700} height={770} sizes="(max-width: 1240px) 100vw, 1200px" />
          <figcaption>⌥⌘B on tailwindcss.com. Three parts of the same panel.</figcaption>
        </figure>
      </section>

      <section className="nm-wrap x-sec" aria-labelledby="ours">
        <h2 id="ours" className="x-h2" data-reveal>It knows our other apps</h2>
        <p className="x-lede fj-under">Use Graphite or Cinderra? Switch them on in Settings, under Features. They’re off until you do, nothing goes over until you press Send, and private tabs never send anything.</p>
        <ul className="fj-ours">
          {CONNECTED.map((a) => (
            <li key={a.name}>
              <h3><a href={a.url}>{a.name}</a></h3>
              <p>{a.text}</p>
              <code>{a.key}</code>
            </li>
          ))}
        </ul>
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

      <section className="nm-wrap x-sec x-split fj-privacy" aria-labelledby="privacy">
        <div>
          <h2 id="privacy" className="x-h2" data-reveal>See who’s following you</h2>
          <p className="x-lede fj-gap">Fjord stops ads and known trackers, then shows you which companies tried, on which sites, and what they were after.</p>
          <p className="fj-plain">There’s no account. The list stays on your Mac, and so do your history and your notes, unless you send one somewhere yourself. Addresses are checked for fraud and malware on the Mac too.</p>
        </div>
        <figure className="fj-shot" data-reveal>
          <Image src="/fjord/privacy.webp" alt="Fjord’s privacy page, with trackers blocked and let through for each day" width={1760} height={1210} sizes="(max-width: 860px) 100vw, 680px" />
          <figcaption>The privacy page, filled with example data.</figcaption>
        </figure>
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
      </section>
    </>
  );
}
