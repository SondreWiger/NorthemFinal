'use client';
// The interactive parts of the SSTV brand pages: logo picker, colour swatches,
// type tester, the lean demo and the file archive. The file list comes from
// sstv-brand-files.ts, generated from the brand kit (see that file's header).
import { useEffect, useMemo, useState } from 'react';
import { BRAND_FILES, type BrandFile, type BrandItem } from './sstv-brand-files';
import './sstv-brand.css';

const BY_ID = new Map(BRAND_FILES.map((i) => [i.id, i]));
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const FMT: Record<string, string> = { svg: 'SVG', pdf: 'PDF', png: 'PNG', 'png-4k': 'PNG 4K', ase: 'ASE', gpl: 'GPL', css: 'CSS', json: 'JSON', ttf: 'TTF', zip: 'ZIP' };
const fileName = (f: BrandFile) => f.href.split('/').pop()!;

export function Downloads({ item, compact }: { item: BrandItem; compact?: boolean }) {
  return (
    <div className={`bk-dl${compact ? ' bk-dl-sm' : ''}`}>
      {item.files.map((f) => (
        <a key={f.href} href={f.href} download={fileName(f)} title={`${fileName(f)}${f.w ? `, ${f.w} x ${f.h} px` : ''}`}>
          <b>{FMT[f.fmt] ?? f.fmt.toUpperCase()}</b><span>{kb(f.bytes)}</span>
        </a>
      ))}
    </div>
  );
}

// ---------- logo picker ----------
const LAYOUTS = [
  { key: 'badge', label: 'Badge', note: 'The main mark. Use it first, at any size from a favicon to a van.' },
  { key: 'wordmark', label: 'Wordmark', note: 'The full name on one line, for places people meet the channel for the first time.' },
  { key: 'stacked', label: 'Stacked', note: 'Three lines, like the site. For square and tall spaces.' },
  { key: 'horizontal', label: 'Badge + name', note: 'For headers, credits and anywhere the badge alone is too little.' },
  { key: 'mtb', label: 'MTB', note: 'Badge plus sport, for thumbnails, playlists and sport-only edits.' },
  { key: 'ski', label: 'Ski', note: 'Badge plus sport, for thumbnails, playlists and sport-only edits.' },
  { key: 'board', label: 'Snowboard', note: 'Badge plus sport, for thumbnails, playlists and sport-only edits.' },
  { key: 'stack-icon', label: 'Icon SS/TV', note: 'Square icon on a transparent ground. Stickers, watermarks, merch.' },
  { key: 's-icon', label: 'Icon S', note: 'The smallest mark. Favicons and tiny spaces only.' },
] as const;
const GROUNDS = [
  { key: 'ink', label: 'Black', way: 'on-dark', why: 'On black and dark footage: the colour version made for dark grounds.' },
  { key: 'paper', label: 'White', way: 'on-light', why: 'On white and paper: the badge turns black with yellow letters.' },
  { key: 'yellow', label: 'Hi-vis', way: 'on-light', why: 'On the yellow: the black version reads best.' },
  { key: 'photo', label: 'Busy photo', way: 'white', why: 'Over a busy frame: one colour, white. Use black on bright snow.' },
] as const;
const logoId = (layout: string, way: string) => {
  if (['mtb', 'ski', 'board'].includes(layout)) return `logos/sports/sstv-${layout}-${way}`;
  if (layout === 'stack-icon') return `logos/icon/transparent/sstv-icon-stack-${way}`;
  if (layout === 's-icon') return `logos/icon/transparent/sstv-icon-s-${way}`;
  return `logos/${layout}/sstv-${layout}-${way}`;
};

export function LogoPicker() {
  const [layout, setLayout] = useState<string>('badge');
  const [ground, setGround] = useState<string>('ink');
  const g = GROUNDS.find((x) => x.key === ground)!;
  const l = LAYOUTS.find((x) => x.key === layout)!;
  const item = BY_ID.get(logoId(layout, g.way));
  const icon = layout.endsWith('icon');
  return (
    <div className="bk-pick">
      <div className="bk-pick-ctl">
        <fieldset><legend className="v-mono">Logo</legend>
          <div className="bk-chips">{LAYOUTS.map((x) => <button key={x.key} type="button" aria-pressed={layout === x.key} onClick={() => setLayout(x.key)}>{x.label}</button>)}</div>
        </fieldset>
        <fieldset><legend className="v-mono">Ground</legend>
          <div className="bk-chips">{GROUNDS.map((x) => <button key={x.key} type="button" aria-pressed={ground === x.key} onClick={() => setGround(x.key)} data-g={x.key}>{x.label}</button>)}</div>
        </fieldset>
        <p className="bk-pick-note">{l.note}</p>
        <p className="bk-pick-why"><span className="v-mono">Use {g.way}</span>{g.why}</p>
        {item ? <Downloads item={item} /> : null}
      </div>
      <div className="bk-stage" data-g={ground}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item?.preview ? <img src={item.preview} alt={`${l.label}, ${g.way}`} style={{ width: icon ? 'min(46%, 300px)' : layout === 'stacked' ? 'min(62%, 440px)' : layout === 'badge' ? 'min(56%, 420px)' : '84%' }} /> : null}
        <span className="bk-stage-k v-mono">{item?.name}</span>
      </div>
    </div>
  );
}

// ---------- colours ----------
type Swatch = { name: string; hex: string; rgb: string; cmyk: string; role: string };
export function Swatches({ list }: { list: Swatch[] }) {
  const [mode, setMode] = useState<'hex' | 'rgb' | 'cmyk'>('hex');
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (s: Swatch) => {
    const v = mode === 'hex' ? s.hex : mode === 'rgb' ? `rgb(${s.rgb.split(' ').join(', ')})` : `cmyk(${s.cmyk.split(' ').join(', ')})`;
    try { await navigator.clipboard.writeText(v); setCopied(s.name); setTimeout(() => setCopied(null), 1400); } catch { setCopied(null); }
  };
  return (
    <div>
      <div className="bk-chips bk-mode" role="group" aria-label="Copy as">
        {(['hex', 'rgb', 'cmyk'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{m.toUpperCase()}</button>)}
        <span className="v-mono bk-mode-k">Click a colour to copy it</span>
      </div>
      <ul className="bk-sw">
        {list.map((s, i) => (
          <li key={s.name} className={i < 3 ? 'bk-sw-big' : ''}>
            <button type="button" onClick={() => copy(s)} style={{ background: s.hex, color: ['Ink', 'Surface', 'Line'].includes(s.name) ? '#f4f4f0' : '#0a0a0a' }} aria-label={`Copy ${s.name}`}>
              <strong>{s.name}</strong>
              <span className="v-mono">{copied === s.name ? 'Copied' : mode === 'hex' ? s.hex : mode === 'rgb' ? `RGB ${s.rgb}` : `CMYK ${s.cmyk}`}</span>
            </button>
            <p>{s.role}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- type tester ----------
const ROLES = {
  display: { label: 'Display', css: { fontFamily: 'var(--font-display)', fontWeight: 900, fontStretch: '125%', textTransform: 'uppercase', letterSpacing: '-.035em', lineHeight: .86 }, spec: 'Archivo 900, width 125%, uppercase, tracking -0.035em, leading 0.84, leaned 9°', size: 96 },
  body: { label: 'Body', css: { fontFamily: 'var(--font-body)', fontWeight: 400, lineHeight: 1.5 }, spec: 'Instrument Sans 400 / 600, sentence case, leading 1.5, never leaned', size: 24 },
  mono: { label: 'Label', css: { fontFamily: 'var(--font-mono)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.14em', lineHeight: 1.5 }, spec: 'JetBrains Mono 500 / 700, uppercase, tracking +0.14em. Places, dates, episode numbers', size: 16 },
} as const;
export function TypeTester() {
  const [role, setRole] = useState<keyof typeof ROLES>('display');
  const [text, setText] = useState('The Gullia line');
  const [size, setSize] = useState<number>(ROLES.display.size);
  const r = ROLES[role];
  return (
    <div className="bk-type">
      <div className="bk-type-ctl">
        <div className="bk-chips" role="group" aria-label="Style">{(Object.keys(ROLES) as (keyof typeof ROLES)[]).map((k) => <button key={k} type="button" aria-pressed={role === k} onClick={() => { setRole(k); setSize(ROLES[k].size); }}>{ROLES[k].label}</button>)}</div>
        <label className="bk-field"><span className="v-mono">Your text</span><input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} /></label>
        <label className="bk-field"><span className="v-mono">Size {size} px</span><input type="range" min={12} max={160} value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        <p className="bk-type-spec v-mono">{r.spec}</p>
      </div>
      <div className="bk-type-out"><span style={{ ...(r.css as React.CSSProperties), fontSize: size, display: 'block', transform: role === 'display' ? 'var(--lean)' : undefined, transformOrigin: 'left bottom' }}>{text || 'Type something'}</span></div>
    </div>
  );
}

// ---------- the lean ----------
export function LeanDemo() {
  const [deg, setDeg] = useState(-9);
  const verdict = deg === -9 ? ['ok', 'Right. Forward, 9°. This is the SSTV lean.'] : deg === 0 ? ['no', 'Standing still. Our type never stands upright.'] : deg > 0 ? ['no', 'Leaning back. That reads as braking.'] : ['no', `${Math.abs(deg)}° is not 9°. One angle, everywhere.`];
  return (
    <div className="bk-lean">
      <div className="bk-lean-out"><span className="bk-lean-w" style={{ transform: `skewX(${deg}deg)` }}>Gullia</span></div>
      <label className="bk-field"><span className="v-mono">Angle {deg}°</span><input type="range" min={-20} max={12} value={deg} onChange={(e) => setDeg(+e.target.value)} /></label>
      <p className={`bk-lean-v bk-${verdict[0]}`}><b className="v-mono">{verdict[0] === 'ok' ? 'Yes' : 'No'}</b>{verdict[1]}</p>
      {deg !== -9 ? <button type="button" className="v-more" onClick={() => setDeg(-9)}>Reset to -9°</button> : null}
    </div>
  );
}

// ---------- archive ----------
const KINDS = [
  { key: 'all', label: 'All' }, { key: 'logo', label: 'Logos' }, { key: 'icon', label: 'Icons' }, { key: 'video', label: 'Video' },
  { key: 'social', label: 'Social' }, { key: 'colour', label: 'Colour' }, { key: 'type', label: 'Type' }, { key: 'guide', label: 'Guide' }, { key: 'zip', label: 'Zips' },
] as const;
const WAYS = ['any', 'on-dark', 'on-light', 'black', 'white'] as const;
const LIGHT = (i: BrandItem) => i.way === 'on-light' || i.way === 'black';
const pretty = (i: BrandItem) => i.name.replace(/^sstv-/, '').replace(/-/g, ' ');

export function Archive() {
  const [kind, setKind] = useState<string>('all');
  const [way, setWay] = useState<string>('any');
  const [q, setQ] = useState('');
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); if (KINDS.some((k) => k.key === h)) setKind(h); };
    read(); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read);
  }, []);
  const pick = (k: string) => { setKind(k); history.replaceState(null, '', k === 'all' ? location.pathname : `#${k}`); };
  const list = useMemo(() => BRAND_FILES.filter((i) =>
    (kind === 'all' || i.kind === kind) && (way === 'any' || i.way === way) && (!q || `${i.name} ${i.folder}`.toLowerCase().includes(q.toLowerCase()))), [kind, way, q]);
  const count = (k: string) => (k === 'all' ? BRAND_FILES.length : BRAND_FILES.filter((i) => i.kind === k).length);
  return (
    <div className="bk-arc">
      <div className="bk-arc-ctl">
        <div className="bk-chips" role="group" aria-label="Kind">{KINDS.map((k) => <button key={k.key} type="button" aria-pressed={kind === k.key} onClick={() => pick(k.key)}>{k.label} <b>{count(k.key)}</b></button>)}</div>
        <div className="bk-arc-row">
          <div className="bk-chips" role="group" aria-label="Colourway">{WAYS.map((w) => <button key={w} type="button" aria-pressed={way === w} onClick={() => setWay(w)}>{w === 'any' ? 'Any colourway' : w}</button>)}</div>
          <label className="bk-search"><span className="v-mono">Search</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="badge, lower third, banner" /></label>
        </div>
        <p className="v-mono bk-arc-n" aria-live="polite">{list.length} {list.length === 1 ? 'item' : 'items'}</p>
      </div>
      {list.length ? (
        <ul className="bk-arc-grid">
          {list.map((i) => (
            <li key={i.id}>
              <div className={`bk-arc-prev${LIGHT(i) ? ' bk-light' : ''}${i.kind === 'video' && /lt-|overlay|chapter|bug/.test(i.name) ? ' bk-stripe' : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.preview ? <img src={i.preview} alt="" loading="lazy" /> : <span className="v-mono">{i.files[0]?.fmt.toUpperCase()}</span>}
              </div>
              <div className="bk-arc-meta">
                <strong>{pretty(i)}</strong>
                <span className="v-mono">{i.folder.replace(/^logos\//, '')}{(() => { const p = i.files.find((f) => f.w); return p ? ` / ${p.w} x ${p.h}` : ''; })()}</span>
              </div>
              <Downloads item={i} compact />
            </li>
          ))}
        </ul>
      ) : <p className="v-lede">Nothing matches. <button type="button" className="v-more" onClick={() => { setKind('all'); setWay('any'); setQ(''); }}>Show everything</button></p>}
    </div>
  );
}

export function FileButtons({ ids }: { ids: string[] }) {
  return <div className="bk-files">{ids.map((id) => BY_ID.get(id)).filter(Boolean).map((i) => <div key={i!.id}><span className="v-mono">{pretty(i!)}</span><Downloads item={i!} /></div>)}</div>;
}
