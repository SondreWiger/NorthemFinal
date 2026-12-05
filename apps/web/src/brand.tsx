// The brand page every site has at /brand: that house's logos with exact
// download files, its colours, its typefaces and the rules for using them.
// The files in public/brand are built by northem-brand/logos/source in the
// project files (build_logos.py + render.cjs). Rebuild there and copy over;
// don't edit the files here by hand.
import type { SiteKey } from '@northem/core/types';
import { siteUrl } from '@northem/core/env';
import { SITE_CONFIG } from './sites';
import './brand.css';

type House = 'northem' | 'productions' | 'development' | 'specprod' | 'sonorthem';
type Ground = { bg: string; fg: string };
type Colour = { hex: string; name: string; use: string };
type Face = { name: string; css: string; weight: number; role: string; url: string; style?: 'italic'; stretch?: string };

const HOUSE_OF: Record<SiteKey, House> = { landing: 'northem', prod: 'productions', dev: 'development', specprod: 'specprod', so: 'sonorthem', sstv: 'productions' };
const SITE_OF: Record<House, SiteKey> = { northem: 'landing', productions: 'prod', development: 'dev', specprod: 'specprod', sonorthem: 'so' };

const gf = (name: string) => `https://fonts.google.com/specimen/${name.replace(/ /g, '+')}`;
const BODY: Face = { name: 'Instrument Sans', css: 'var(--f-sans)', weight: 400, role: 'Body text, forms and buttons on every Northem site', url: gf('Instrument Sans') };
const MONO: Face = { name: 'JetBrains Mono', css: 'var(--f-jet)', weight: 400, role: 'Code, timecode and numbers in tables', url: gf('JetBrains Mono') };

interface HouseInfo {
  name: string;
  native: 'dark' | 'light';
  dark: Ground;
  light: Ground;
  colours: Colour[];
  display: Face[];
  fullname: boolean;
}

// Colours marked "derived" are not in DESIGN.md: they are the house accent made
// lighter or darker so the logo keeps at least 3:1 contrast on the other ground.
const HOUSES: Record<House, HouseInfo> = {
  northem: {
    name: 'Northem', native: 'dark', fullname: false,
    dark: { bg: '#0f0e0d', fg: '#efe9e1' }, light: { bg: '#f4f1ee', fg: '#141210' },
    colours: [
      { hex: '#FF5A1F', name: 'Northem orange', use: 'The sparkle, links and the one main action on a page' },
      { hex: '#E04A12', name: 'Orange 600', use: 'Orange on paper and light grounds' },
      { hex: '#0F0E0D', name: 'Warm black', use: 'Page background' },
      { hex: '#181614', name: 'Surface', use: 'Raised areas, inputs' },
      { hex: '#EFE9E1', name: 'Bone', use: 'Text and the N on dark grounds' },
      { hex: '#A89F94', name: 'Muted', use: 'Secondary text' },
      { hex: '#F4F1EE', name: 'Paper', use: 'Light grounds, print' },
    ],
    display: [{ name: 'Space Grotesk', css: 'var(--f-space)', weight: 500, role: 'The logo name and headings', url: gf('Space Grotesk') }],
  },
  productions: {
    name: 'Northem Productions', native: 'dark', fullname: true,
    dark: { bg: '#120f0c', fg: '#f1e8dc' }, light: { bg: '#f4f1ee', fg: '#141210' },
    colours: [
      { hex: '#D9A54A', name: 'Amber', use: 'The mark, links and the main action' },
      { hex: '#8C6A12', name: 'Light gold', use: 'The mark on paper and light grounds' },
      { hex: '#120F0C', name: 'Tungsten black', use: 'Page background' },
      { hex: '#1B1714', name: 'Surface', use: 'Raised areas, inputs' },
      { hex: '#F1E8DC', name: 'Cream', use: 'Text on dark grounds' },
      { hex: '#AE9F8C', name: 'Muted', use: 'Secondary text' },
    ],
    display: [
      { name: 'Playfair Display', css: 'var(--f-playfair)', weight: 500, role: 'The logo name and headings', url: gf('Playfair Display') },
      { name: 'Playfair Display Italic', css: 'var(--f-playfair)', weight: 500, style: 'italic', role: 'Quotes and taglines, sparingly', url: gf('Playfair Display') },
    ],
  },
  development: {
    name: 'Northem Development', native: 'light', fullname: true,
    dark: { bg: '#16181a', fg: '#f5f4f0' }, light: { bg: '#f5f4f0', fg: '#16181a' },
    colours: [
      { hex: '#0B6E8C', name: 'Teal', use: 'The mark, links and the main action' },
      { hex: '#3AA6C4', name: 'Light teal (derived)', use: 'The mark on dark grounds' },
      { hex: '#F5F4F0', name: 'Paper', use: 'Page background' },
      { hex: '#FFFFFF', name: 'Surface', use: 'Raised areas, inputs' },
      { hex: '#16181A', name: 'Ink', use: 'Text' },
      { hex: '#5B6066', name: 'Muted', use: 'Secondary text' },
    ],
    display: [{ name: 'Space Grotesk', css: 'var(--f-space)', weight: 500, role: 'The logo name and headings', url: gf('Space Grotesk') }],
  },
  specprod: {
    name: 'Specprod', native: 'dark', fullname: false,
    dark: { bg: '#111416', fg: '#e9eef1' }, light: { bg: '#eef1f3', fg: '#111416' },
    colours: [
      { hex: '#FF6A2B', name: 'Safety orange', use: 'The mark, links and the main action' },
      { hex: '#C94716', name: 'Deep orange (derived)', use: 'The mark on light grounds' },
      { hex: '#111416', name: 'Cold grey', use: 'Page background' },
      { hex: '#191D20', name: 'Surface', use: 'Raised areas, inputs' },
      { hex: '#E9EEF1', name: 'Frost', use: 'Text on dark grounds' },
      { hex: '#9AA5AD', name: 'Muted', use: 'Secondary text' },
    ],
    display: [
      { name: 'Archivo', css: 'var(--f-archivo)', weight: 500, role: 'The logo name', url: gf('Archivo') },
      { name: 'Archivo Condensed Bold', css: 'var(--f-archivo)', weight: 700, stretch: '75%', role: 'Headings (Archivo at 75% width, weight 700)', url: gf('Archivo') },
    ],
  },
  sonorthem: {
    name: 'SoNorthem', native: 'light', fullname: false,
    dark: { bg: '#1d1320', fg: '#fbf6f1' }, light: { bg: '#fbf6f1', fg: '#1d1320' },
    colours: [
      { hex: '#D61F5C', name: 'Pink', use: 'The mark, links and the main action' },
      { hex: '#FF5C8F', name: 'Light pink (derived)', use: 'The mark on dark grounds' },
      { hex: '#FBF6F1', name: 'Warm paper', use: 'Page background' },
      { hex: '#FFFFFF', name: 'Surface', use: 'Raised areas, inputs' },
      { hex: '#1D1320', name: 'Plum ink', use: 'Text' },
      { hex: '#645868', name: 'Muted', use: 'Secondary text' },
    ],
    display: [
      { name: 'Bricolage Grotesque', css: 'var(--f-bricolage)', weight: 500, role: 'The logo name', url: gf('Bricolage Grotesque') },
      { name: 'Bricolage Grotesque ExtraBold', css: 'var(--f-bricolage)', weight: 800, role: 'Headings', url: gf('Bricolage Grotesque') },
    ],
  },
};

const PRODUCTS = [
  { slug: 'screenplay-studio', name: 'Screenplay Studio', url: 'https://screenplaystudio.fun' },
  { slug: 'cinderra', name: 'Cinderra', url: 'https://cinderra.fun' },
  { slug: 'graphite', name: 'Graphite', url: 'https://graphite.cinderra.fun' },
  { slug: 'tvos', name: 'TVOS', url: null },
  { slug: 'micron', name: 'Micron', url: null },
  { slug: 'philia', name: 'Philia', url: 'https://philia.app' },
];

const LAYOUTS = [
  { key: 'horizontal', name: 'Horizontal', use: 'The default. Headers, letterheads, slides.' },
  { key: 'fullname', name: 'Full name', use: 'Where people don\'t know the house yet: press, credits, partner pages.' },
  { key: 'stacked', name: 'Stacked', use: 'Square and narrow spaces: profile pictures, merch, the end of a video.' },
  { key: 'symbol', name: 'Symbol', use: 'Small spaces, and where the name is already nearby.' },
] as const;

const WAYS = [
  { key: 'on-dark', name: 'Colour, for dark grounds', ground: 'dark' as const },
  { key: 'on-light', name: 'Colour, for light grounds', ground: 'light' as const },
  { key: 'black', name: 'Black', ground: { bg: '#ffffff', fg: '#000' } },
  { key: 'white', name: 'White', ground: { bg: '#111111', fg: '#fff' } },
];

const CLASSIC = [
  { key: 'orange-on-ink', name: 'Orange on ink', bg: '#0d0c0b' },
  { key: 'paper', name: 'Paper', bg: '#f4f1ee' },
  { key: 'ink-on-orange', name: 'Ink on orange', bg: '#ff5a1f' },
  { key: 'black', name: 'Black', bg: '#ffffff' },
  { key: 'white', name: 'White', bg: '#111111' },
];

const f = (house: House | 'products', file: string) => `/brand/${house}/${file}`;

function Files({ base }: { base: string }) {
  return (
    <span className="b-files">
      {(['svg', 'pdf', 'png'] as const).map((ext) => (
        <a key={ext} href={`${base}.${ext}`} download>{ext.toUpperCase()}</a>
      ))}
    </span>
  );
}

function LogoTile({ src, bg, label, base, tall }: { src: string; bg: string; label: string; base: string; tall?: boolean }) {
  return (
    <figure className="b-tile">
      <div className={`b-art${tall ? ' b-art-tall' : ''}`} style={{ background: bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={label} loading="lazy" />
      </div>
      <figcaption><span>{label}</span><Files base={base} /></figcaption>
    </figure>
  );
}

export function BrandPage({ site }: { site: SiteKey }) {
  const house = HOUSE_OF[site];
  const h = HOUSES[house];
  const faces = [...h.display, BODY, MONO];
  const layouts = LAYOUTS.filter((l) => l.key !== 'fullname' || h.fullname);
  const nat = h[h.native];

  return (
    <div className="b-page">
      <header className="page-head nm-wrap">
        <span className="nm-kicker">Brand</span>
        <h1>{h.name} logos and style</h1>
        <p>The exact logo files, colours and typefaces for {h.name}. Download what you need and use the files as they are, without redrawing or recolouring them.</p>
        <p className="b-actions">
          <a className="nm-btn nm-btn-primary" href={`/brand/zips/${house}-logos.zip`} download>Download all {h.name} logos (.zip)</a>
          <a className="nm-btn" href="/brand/northem-logo-sheet.pdf">Full logo sheet (PDF)</a>
        </p>
      </header>

      <section className="nm-wrap">
        <div className="b-hero" style={{ background: nat.bg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f(house, `${house}-horizontal-${h.native === 'dark' ? 'on-dark' : 'on-light'}.svg`)} alt={`${h.name} logo`} />
        </div>
        <p className="h-plain b-formats">Every logo comes as <strong>SVG</strong> for screens and design tools, <strong>PDF</strong> for print, and <strong>PNG</strong> with a transparent background for everything else. The name is drawn as outlines, so the files look right without the fonts installed.</p>
      </section>

      {layouts.map((l) => (
        <section key={l.key} className="nm-wrap h-section b-sec">
          <div className="h-head"><h2 className="h-h2">{l.name}</h2></div>
          <p className="h-sub">{l.use}</p>
          <div className="b-grid">
            {WAYS.map((w) => {
              const g = typeof w.ground === 'string' ? h[w.ground] : w.ground;
              const name = `${house}-${l.key}-${w.key}`;
              return <LogoTile key={w.key} src={f(house, `${name}.svg`)} bg={g.bg} label={w.name} base={f(house, name)} tall={l.key !== 'horizontal' && l.key !== 'fullname'} />;
            })}
          </div>
        </section>
      ))}

      {house === 'productions' ? (
        <section className="nm-wrap h-section b-sec">
          <div className="h-head"><h2 className="h-h2">Casting</h2></div>
          <p className="h-sub">The lockup used by the casting app at casting.prod.northem.group.</p>
          <div className="b-grid">
            {WAYS.map((w) => {
              const g = typeof w.ground === 'string' ? h[w.ground] : w.ground;
              const name = `casting-horizontal-${w.key}`;
              return <LogoTile key={w.key} src={f(house, `${name}.svg`)} bg={g.bg} label={w.name} base={f(house, name)} />;
            })}
          </div>
        </section>
      ) : null}

      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">App icon and favicon</h2></div>
        <p className="h-sub">Square icons for apps, social profiles and browser tabs. The favicon is drawn with less margin so it stays readable at 16 pixels.</p>
        <div className="b-icons">
          {[
            { file: `${house}-app-icon`, label: 'App icon', exts: ['svg', 'pdf', 'png'] },
            { file: `${house}-app-icon-accent`, label: 'App icon, accent', exts: ['svg', 'pdf', 'png'] },
            { file: `${house}-favicon`, label: 'Favicon', exts: ['svg'] },
          ].map((i) => (
            <figure key={i.file}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f(house, `${i.file}.svg`)} alt={i.label} loading="lazy" />
              <figcaption><span>{i.label}</span><span className="b-files">{i.exts.map((e) => <a key={e} href={f(house, `${i.file}.${e}`)} download>{e.toUpperCase()}</a>)}</span></figcaption>
            </figure>
          ))}
          <figure>
            <div className="b-pngs">PNG</div>
            <figcaption><span>Ready-made sizes</span><span className="b-files">{[32, 180, 512].map((s) => <a key={s} href={f(house, `${house}-icon-${s}.png`)} download>{s}px</a>)}</span></figcaption>
          </figure>
        </div>
      </section>

      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">Colours</h2></div>
        <ul className="b-swatches">
          {h.colours.map((c) => (
            <li key={c.hex + c.name}>
              <i style={{ background: c.hex }} aria-hidden />
              <div><strong>{c.name}</strong><code>{c.hex}</code><span>{c.use}</span></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">Typefaces</h2></div>
        <p className="h-sub">All free from Google Fonts under the SIL Open Font License. Use the logo files for the logo itself; the typefaces are for everything around it.</p>
        <dl className="h-rows b-type">
          {faces.map((t) => (
            <div key={t.name}>
              <dt>
                {t.name}
                <a className="h-link b-dl" href={t.url} target="_blank" rel="noreferrer">Get it on Google Fonts</a>
              </dt>
              <dd>
                <span className="b-sample" style={{ fontFamily: t.css, fontWeight: t.weight, fontStyle: t.style, fontStretch: t.stretch }}>
                  {t === MONO ? '00:01:24:12  #FF5A1F' : 'Perfect imperfections'}
                </span>
                <span>{t.role}. Weight {t.weight}.</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">Using the logo</h2></div>
        <dl className="h-rows">
          <div><dt>Clear space</dt><dd>Keep empty space around the logo equal to half the height of the N symbol, on every side.</dd></div>
          <div><dt>Smallest size</dt><dd>The symbol alone: 16 pixels or 5 mm. In a lockup, the N at least 20 pixels or 6 mm tall. Smaller than that, use the favicon.</dd></div>
          <div><dt>Which version</dt><dd>Use the colour logo made for the ground it sits on. On photos, use black or white, whichever reads better.</dd></div>
          <div><dt>Please don&apos;t</dt><dd>Recolour, stretch, rotate or re-space the logo. Don&apos;t retype the name in another font, add outlines, shadows, glows or gradients, or put a colour logo on a busy photo.</dd></div>
          <div><dt>Writing the name</dt><dd>{h.name}, written exactly like that. Northem is not a registered company name, so never add &quot;AS&quot; or another suffix.</dd></div>
        </dl>
      </section>

      {house === 'northem' ? <HubExtras /> : null}
      {house === 'development' ? <Products /> : null}

      <section className="nm-wrap h-section b-sec">
        <p className="h-plain">Need a format that isn&apos;t here, or using the logo somewhere unusual? <a className="h-link" href="/contact">Ask us</a>.</p>
      </section>
    </div>
  );
}

function HubExtras() {
  return (
    <>
      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">The houses</h2></div>
        <p className="h-sub">Each house has its own colours and typeface, and its own brand page.</p>
        <dl className="h-rows b-houses">
          {(Object.keys(HOUSES) as House[]).filter((k) => k !== 'northem').map((k) => (
            <div key={k}>
              <dt>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f(k, `${k}-horizontal-on-${HOUSES[k].native}.svg`)} alt={HOUSES[k].name} style={{ background: HOUSES[k][HOUSES[k].native].bg }} />
              </dt>
              <dd>
                <a className="h-link" href={siteUrl(SITE_OF[k], '/brand')}>{HOUSES[k].name} brand page</a>
                <a className="h-link" href={`/brand/zips/${k}-logos.zip`} download>All logos (.zip)</a>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="nm-wrap h-section b-sec">
        <div className="h-head"><h2 className="h-h2">Classic wordmark</h2></div>
        <p className="h-sub">NORTHEM in Space Grotesk Bold capitals, from the Northem Design Guide. For film posters, title cards and end cards. The versions with a house name under it are in the Northem zip.</p>
        <div className="b-grid">
          {CLASSIC.map((c) => {
            const name = `northem-classic-${c.key}`;
            return <LogoTile key={c.key} src={f('northem', `classic/${name}.svg`)} bg={c.bg} label={c.name} base={f('northem', `classic/${name}`)} />;
          })}
        </div>
      </section>
      <Products />
    </>
  );
}

function Products() {
  return (
    <section className="nm-wrap h-section b-sec">
      <div className="h-head"><h2 className="h-h2">Product icons</h2></div>
      <p className="h-sub">Made by Northem Development. Each product keeps its own icon and colour; please don&apos;t recolour them.</p>
      <div className="b-icons">
        {PRODUCTS.map((p) => (
          <figure key={p.slug}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f('products', `${p.slug}/${p.slug}-icon.svg`)} alt={`${p.name} icon`} loading="lazy" />
            <figcaption>
              <span>{p.url ? <a className="h-link" href={p.url}>{p.name}</a> : p.name}</span>
              <Files base={f('products', `${p.slug}/${p.slug}-icon`)} />
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export const brandTitle = (site: SiteKey) => `${SITE_CONFIG[site].name} brand and logos`;
