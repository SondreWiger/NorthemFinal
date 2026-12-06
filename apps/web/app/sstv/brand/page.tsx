import type { Metadata } from 'next';
import { VTop } from '@/sstv-ui';
import { FileButtons, LeanDemo, LogoPicker, Swatches, TypeTester } from '@/sstv-brand-ui';

export const metadata: Metadata = { title: 'Brand', description: 'How to use the Spoke Society TV logos, colours and type, with every file to download.' };

const COLOURS = [
  { name: 'Ink', hex: '#0A0A0A', rgb: '10 10 10', cmyk: '0 0 0 96', role: 'Every background. The channel lives on black.' },
  { name: 'Hi-vis', hex: '#E4FF1A', rgb: '228 255 26', cmyk: '11 0 90 0', role: 'The one accent: the badge, TV and buttons. One yellow thing per frame.' },
  { name: 'Paper', hex: '#F4F4F0', rgb: '244 244 240', cmyk: '0 0 2 4', role: 'Type on ink. Never pure white on screen.' },
  { name: 'Surface', hex: '#121212', rgb: '18 18 18', cmyk: '0 0 0 93', role: 'Cards and panels on ink.' },
  { name: 'Line', hex: '#262626', rgb: '38 38 38', cmyk: '0 0 0 85', role: '1 px rules and borders.' },
  { name: 'Muted', hex: '#A3A3A0', rgb: '163 163 160', cmyk: '0 0 2 36', role: 'Secondary text and meta.' },
  { name: 'MTB', hex: '#FF5A1F', rgb: '255 90 31', cmyk: '0 65 88 0', role: 'Labels mountain bike content. Nothing else.' },
  { name: 'Ski', hex: '#7FD6FF', rgb: '127 214 255', cmyk: '50 16 0 0', role: 'Labels ski content. Nothing else.' },
  { name: 'Snowboard', hex: '#E4FF1A', rgb: '228 255 26', cmyk: '11 0 90 0', role: 'Snowboard uses Hi-vis. Label it with the word, not a new colour.' },
];

const DONTS = [
  { n: '4.1', t: "Don't straighten it", s: 'The lean is the logo.', style: { transform: 'skewX(9deg)' } },
  { n: '4.2', t: "Don't recolour it", s: 'Four colourways, nothing else.', style: { filter: 'hue-rotate(150deg)' } },
  { n: '4.3', t: "Don't stretch it", s: 'Scale it from a corner.', style: { transform: 'scaleX(1.45)' } },
  { n: '4.4', t: "Don't add effects", s: 'No glows, shadows or outlines.', style: { filter: 'drop-shadow(0 0 14px #ff5a1f) drop-shadow(6px 6px 0 #7fd6ff)' } },
  { n: '4.5', t: "Don't turn it", s: 'It runs level, always.', style: { transform: 'rotate(-14deg)' } },
  { n: '4.6', t: "Don't fade it", s: 'Full strength, or the corner bug at 85%.', style: { opacity: 0.3 } },
];

const RULES: [string, string][] = [
  ['Everything that moves leans forward', 'Display type and blocks lean 9°. Body text and labels stay upright.'],
  ['One yellow per frame', 'Hi-vis marks the one thing to look at. Black does the rest.'],
  ['Sport colours only label the sport', 'Orange is MTB, blue is ski. They never decorate.'],
  ['Square corners, thin lines', 'Radius 0. Lines 1 px. No gradients, glows or drop shadows.'],
  ['Keep the edges clear', 'Nothing within 96 px of the frame edge at 1080p (192 px at 4K).'],
];

const WORDS: [string, string][] = [
  ['The Gullia line, top to bottom', 'INSANE DOWNHILL RUN!!!'],
  ['Couloir at 6 am', "You won't BELIEVE this line"],
  ['Six rails, one run', 'Sickest park edit ever?!'],
  ['Take 12. Landed.', 'Watch till the end'],
  ['New edit from Hemsedal', 'Smash that like button'],
];

const VIDEO = [
  { src: '/sstv/brand/video/lower-thirds/lt-rider-mtb.png', cap: 'Lower third / rider', over: true },
  { src: '/sstv/brand/video/title-cards/title-ski.png', cap: 'Title card / full frame', over: false },
  { src: '/sstv/brand/video/chapters/chapter-01.png', cap: 'Chapter card', over: true },
  { src: '/sstv/brand/video/thumbnails/thumb-mtb-example.png', cap: 'Thumbnail / 1280 x 720', over: false },
  { src: '/sstv/brand/video/end-screen/end-screen.png', cap: 'End screen / last 20 s', over: false },
  { src: '/sstv/brand/video/watermark/corner-bug.png', cap: 'Corner bug / 85% opacity', over: true },
];

const Sec = ({ id, n, title, intro, children }: { id: string; n: string; title: string; intro?: string; children: React.ReactNode }) => (
  <section id={id} className="v-wrap v-sec bk-sec" aria-labelledby={`${id}-h`}>
    <div className="bk-sec-head">
      <span className="v-mono bk-sec-n">{n}</span>
      <h2 id={`${id}-h`} className="v-h2 bk-sec-h">{title}</h2>
      {intro ? <p className="v-lede">{intro}</p> : null}
    </div>
    {children}
  </section>
);

export default function Brand() {
  return (
    <>
      <VTop kicker="Spoke Society TV / Brand" title="Brand" intro={<>How to use the SSTV name, logos, colours and type, in edits, on the web and on everything else. Every single file is in the <a href="/brand/archive">archive</a>.</>} />
      <nav className="v-wrap bk-toc" aria-label="On this page">
        {[['logos', 'Logos'], ['rules', 'Logo rules'], ['colour', 'Colour'], ['type', 'Type'], ['lean', 'The lean'], ['video', 'Video'], ['words', 'Words']].map(([h, l], i) => <a key={h} href={`#${h}`}><span>{String(i + 1).padStart(2, '0')}</span>{l}</a>)}
        <a href="/brand/archive" className="bk-toc-arc">Archive →</a>
      </nav>

      <Sec id="logos" n="01" title="Logos" intro="Pick a logo and the ground it sits on. The page picks the right colourway and gives you the files.">
        <LogoPicker />
      </Sec>

      <Sec id="rules" n="02" title="Logo rules">
        <div className="bk-rules">
          <div className="bk-space">
            <div className="bk-space-box">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sstv/brand/logos/badge/sstv-badge-on-dark.svg" alt="SSTV badge with its clear space marked" />
              <span className="v-mono">Clear space = half the badge height</span>
            </div>
            <table className="bk-table">
              <thead><tr><th>Mark</th><th>Screen</th><th>Print</th></tr></thead>
              <tbody>
                <tr><td>Badge</td><td>16 px tall</td><td>5 mm tall</td></tr>
                <tr><td>Wordmark</td><td>120 px wide</td><td>30 mm wide</td></tr>
                <tr><td>Stacked</td><td>48 px tall</td><td>14 mm tall</td></tr>
                <tr><td>Corner bug</td><td colSpan={2}>46 px tall at 1080p, 96 px from the right, 72 px from the top</td></tr>
              </tbody>
            </table>
          </div>
          <ul className="bk-donts">
            {DONTS.map((d) => (
              <li key={d.n}>
                <div className="bk-dont-art">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/sstv/brand/logos/badge/sstv-badge-on-dark.svg" alt="" style={d.style} />
                  <span className="bk-x" aria-hidden="true" />
                </div>
                <p><span className="v-mono">{d.n}</span><strong>{d.t}</strong>{d.s}</p>
              </li>
            ))}
          </ul>
        </div>
      </Sec>

      <Sec id="colour" n="03" title="Colour" intro="Black, hi-vis and paper do almost all the work. The sport colours only ever say which sport it is.">
        <Swatches list={COLOURS} />
        <FileButtons ids={['colours/sstv-colours', 'colours/sstv-colour-sheet']} />
      </Sec>

      <Sec id="type" n="04" title="Type" intro="Three free typefaces. Try your own words before you put them in an edit.">
        <TypeTester />
        <FileButtons ids={['type/fonts/Archivo', 'type/fonts/InstrumentSans', 'type/fonts/JetBrainsMono-Bold', 'type/sstv-type-sheet']} />
      </Sec>

      <Sec id="lean" n="05" title="The lean" intro="Every block of display type leans forward by exactly 9°. Drag it and see.">
        <div className="bk-lean-wrap">
          <LeanDemo />
          <ol className="bk-numbered">{RULES.map(([a, b], i) => <li key={a}><span className="v-mono">5.{i + 1}</span><div><strong>{a}</strong><p>{b}</p></div></li>)}</ol>
        </div>
      </Sec>

      <Sec id="video" n="06" title="Video" intro="Lower thirds, title cards, chapters, thumbnails, end screen and watermark, at 1080p and 4K. Overlays are transparent PNGs: drop them on the timeline.">
        <ul className="bk-vid">
          {VIDEO.map((v) => (
            <li key={v.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className={v.over ? 'bk-stripe' : ''}><img src={v.src} alt={v.cap} loading="lazy" /></div>
              <span className="v-mono">{v.cap}</span>
            </li>
          ))}
        </ul>
        <p className="bk-row"><a className="v-btn" href="/brand/archive#video">All video files</a><a className="v-more" href="/sstv/brand/guide/sstv-style-guide.pdf" download>Style guide PDF</a></p>
      </Sec>

      <Sec id="words" n="07" title="Words" intro="Say what happened and where. The footage proves it was good.">
        <div className="bk-words">
          <ol className="bk-numbered">
            {[['Numbers beat adjectives', '41 seconds, 3 drops, take 12. Never "insane", "epic" or "sick".'], ['No exclamation marks', 'And no emoji in titles.'], ['Name people and places', 'Riders, spots, the crew, the music.'], ['Crashes are shown, never mocked', 'Say how the rider is. Nobody is the joke.']].map(([a, b], i) => <li key={a}><span className="v-mono">7.{i + 1}</span><div><strong>{a}</strong><p>{b}</p></div></li>)}
          </ol>
          <table className="bk-table bk-wt">
            <thead><tr><th>Write</th><th>Not</th></tr></thead>
            <tbody>{WORDS.map(([a, b]) => <tr key={a}><td>{a}</td><td><s>{b}</s></td></tr>)}</tbody>
          </table>
        </div>
      </Sec>

      <section className="v-wrap v-sec bk-end">
        <h2 className="v-h2">Every file</h2>
        <p className="v-lede">Logos, icons, video graphics, profile images, colours and fonts. Download one file, or a whole zip.</p>
        <p className="bk-row"><a className="v-btn" href="/brand/archive">Open the archive</a><a className="v-more" href="/sstv/brand/zips/sstv-transparent.zip" download>All logos, transparent (zip)</a></p>
      </section>
    </>
  );
}
