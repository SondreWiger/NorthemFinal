'use client';
import { useEffect, useRef, useState } from 'react';

// A small copy of Fjord's tab board: the same cards, pins, cork and strings.
interface Card { id: string; x: number; y: number; title?: string; pic?: string; letter?: [string, string]; text?: string; color?: string }
interface Tie { a: string; b: string; color: string; label?: string }
const COLORS = ['#e0523f', '#f0a03c', '#4fae78', '#4b8cf5', '#9a6cf0'];
const NOTES = ['#ffe58a', '#ffc9a8', '#c5eab0', '#b8dcff'];

const CARDS: Omit<Card, 'x' | 'y'>[] = [
  { id: 'ferry', title: 'Ferry times', pic: '/fjord/day-small.webp' },
  { id: 'cabin', title: 'Cabin by the water', pic: '/fjord/rain-small.webp' },
  { id: 'snow', title: 'Is the pass open?', pic: '/fjord/winter-small.webp' },
  { id: 'food', title: 'Fish soup for six', letter: ['F', '#8b6a5b'] },
  { id: 'note', text: 'Ask Nora if she can bring the dog', color: NOTES[0] },
];
const WIDE: [number, number][] = [[.05, 60], [.31, 270], [.58, 56], [.78, 300], [.055, 330]];
const PHONE: [number, number][] = [[.03, 84], [.53, 150], [.04, 292], [.53, 372], [.05, 490]];
const TIES: Tie[] = [{ a: 'ferry', b: 'cabin', color: COLORS[0]!, label: 'Friday' }, { a: 'cabin', b: 'snow', color: COLORS[3]! }];

export function Board() {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(1144);
  const [cards, setCards] = useState<Card[]>(() => CARDS.map((c, i) => ({ ...c, x: WIDE[i]![0] * 1144, y: WIDE[i]![1] })));
  const [ties, setTies] = useState<Tie[]>(TIES);
  const [held, setHeld] = useState<string | null>(null);          // the card being moved
  const [from, setFrom] = useState<string | null>(null);          // the pin a string is coming from
  const [loose, setLoose] = useState<[number, number] | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const n = useRef(0);
  const phone = wide < 700, cw = phone ? 150 : 200;

  const lay = (w: number) => { const p = w < 700 ? PHONE : WIDE; return (c: Card, i: number): Card => ({ ...c, x: (p[i % 5]![0] + (i > 4 ? .06 : 0)) * w, y: p[i % 5]![1] + (i > 4 ? 40 : 0) }); };
  useEffect(() => {
    let last = 0;
    const see = new ResizeObserver(([e]) => {
      const w = Math.round(e!.contentRect.width);
      if (w === last) return;
      const was = last;
      last = w;
      setWide(w);
      setCards((l) => !was || (was < 700) !== (w < 700) ? l.map(lay(w)) : l.map((c) => ({ ...c, x: (c.x / was) * w })));
    });
    see.observe(box.current!);
    return () => see.disconnect();
  }, []);

  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const put = (id: string, x: number, y: number) => {
    const b = box.current!;
    setCards((l) => l.map((c) => (c.id === id ? { ...c, x: Math.max(4, Math.min(x, b.clientWidth - cw - 4)), y: Math.max(14, Math.min(y, b.clientHeight - 110)) } : c)));
  };
  const tie = (a: string, b: string) => { if (a !== b) setTies((l) => (l.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a)) ? l : [...l, { a, b, color: COLORS[l.length % COLORS.length]! }])); };

  const grab = (e: React.PointerEvent, c: Card) => {
    if (e.button || (e.target as HTMLElement).closest('button, textarea')) return;
    const el = e.currentTarget as HTMLElement, [sx, sy] = spot(e);
    el.setPointerCapture(e.pointerId);
    setHeld(c.id);
    el.onpointermove = (m) => { const [x, y] = spot(m); put(c.id, c.x + x - sx, c.y + y - sy); };
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; setHeld(null); };
  };
  // Drag from a pin to another card, or click one pin and then another.
  const pull = (e: React.PointerEvent, id: string) => {
    if (e.button) return;
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const under = (m: PointerEvent) => document.elementsFromPoint(m.clientX, m.clientY).map((x) => x.closest<HTMLElement>('.fj-card')).find(Boolean)?.dataset.id ?? null;
    let moved = false;
    delete el.dataset.dragged;
    el.onpointermove = (m) => { if (!moved && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return; moved = true; setFrom(id); const t = under(m); setLoose(spot(m)); setAim(t === id ? null : t); };
    el.onpointerup = el.onpointercancel = (m) => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      const t = moved && m.type === 'pointerup' ? under(m) : null;
      if (t) tie(id, t);
      setLoose(null); setAim(null);
      if (moved) { setFrom(null); el.dataset.dragged = '1'; }
    };
  };
  const press = (e: React.MouseEvent, id: string) => {
    const el = e.currentTarget as HTMLElement;
    if (el.dataset.dragged) { delete el.dataset.dragged; return; }
    if (from && from !== id) { tie(from, id); setFrom(null); } else setFrom(from ? null : id);
  };
  const nudge = (e: React.KeyboardEvent, c: Card) => {
    const by = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
    if (e.target !== e.currentTarget || !by) return;
    e.preventDefault();
    put(c.id, c.x + by[0]!, c.y + by[1]!);
  };
  const note = (x: number, y: number) => {
    n.current++;
    setCards((l) => [...l, { id: `n${n.current}`, x: Math.max(4, Math.min(x - cw / 2, wide - cw - 4)), y, text: '', color: NOTES[n.current % NOTES.length] }]);
  };

  const pin = (id: string): [number, number] => { const c = cards.find((k) => k.id === id)!; return [c.x + cw / 2, c.y]; };
  const curve = ([ax, ay]: [number, number], [bx, by]: [number, number]) => {
    const sag = 24 + Math.hypot(bx - ax, by - ay) * .16;
    return `M${ax} ${ay}C${ax + (bx - ax) * .25} ${ay + (by - ay) * .25 + sag} ${ax + (bx - ax) * .75} ${ay + (by - ay) * .75 + sag} ${bx} ${by}`;
  };
  // Where a click cuts the string: all of it but the ends, so the pins stay free.
  const middle = (a: [number, number], b: [number, number]) => {
    const n = curve(a, b).match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
    const at = (t: number, k: number) => (1 - t) ** 3 * n[k]! + 3 * (1 - t) ** 2 * t * n[k + 2]! + 3 * (1 - t) * t * t * n[k + 4]! + t ** 3 * n[k + 6]!;
    return `M${Array.from({ length: 13 }, (_, i) => .14 + i * .06).map((t) => `${at(t, 0).toFixed(1)} ${at(t, 1).toFixed(1)}`).join('L')}`;
  };
  const string = (d: string, color: string) => (
    <>
      <path d={d} stroke="#0003" strokeWidth="3.5" transform="translate(2 5)" />
      <path d={d} stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <path d={d} stroke="#fff7" strokeWidth="1.6" strokeDasharray="3 5" />
    </>
  );

  return (
    <div className="fj-boardwrap">
      <div className="fj-board" ref={box} onDoubleClick={(e) => { if (e.target === e.currentTarget) { const [x, y] = spot(e); note(x, y); } }}>
        {cards.map((c) => (
          <div key={c.id} data-id={c.id} className={`fj-card${c.text !== undefined ? ' is-note' : ''}`} data-held={held === c.id || undefined} data-aim={aim === c.id || undefined}
            style={{ transform: `translate(${c.x}px, ${c.y}px)`, width: cw, background: c.color }} tabIndex={0} role="group" aria-label={c.title ?? 'Note'}
            onPointerDown={(e) => grab(e, c)} onKeyDown={(e) => nudge(e, c)}>
            <button type="button" className="fj-pin" data-on={from === c.id || undefined} aria-label={`Tie ${c.title ?? 'this note'} to another card`} onPointerDown={(e) => pull(e, c.id)} onClick={(e) => press(e, c.id)} />
            {c.text !== undefined
              ? <textarea aria-label="Note" value={c.text} placeholder="Write something" maxLength={90} onChange={(e) => setCards((l) => l.map((k) => (k.id === c.id ? { ...k, text: e.target.value } : k)))} />
              : <>
                <div className="fj-pic" style={c.pic ? { backgroundImage: `url(${c.pic})` } : { background: c.letter![1] }}>{c.letter?.[0]}</div>
                <p>{c.title}</p>
              </>}
          </div>
        ))}
        <svg className="fj-strings" aria-hidden>
          {ties.map((t, i) => {
            const a = pin(t.a), b = pin(t.b), d = curve(a, b), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 + (24 + Math.hypot(b[0] - a[0], b[1] - a[1]) * .16) * .75, w = (t.label?.length ?? 0) * 7.4 + 18;
            return (
              <g key={`${t.a}-${t.b}`}>
                {string(d, t.color)}
                {t.label ? <><rect x={x - w / 2} y={y - 11} width={w} height="22" rx="11" fill={t.color} /><text x={x} y={y + 4.5}>{t.label}</text></> : null}
                <path className="fj-hit" d={middle(a, b)} onClick={() => setTies((l) => l.filter((_, k) => k !== i))} />
              </g>
            );
          })}
          {loose && from ? string(curve(pin(from), loose), COLORS[0]!) : null}
        </svg>
        <div className="fj-board-bar">
          <button type="button" onClick={() => note(wide * (.4 + (n.current % 4) * .06), 120 + (n.current % 5) * 34)} disabled={cards.length > 11}>Note</button>
          <button type="button" onClick={() => setCards((l) => l.map(lay(wide)))}>Tidy</button>
        </div>
      </div>
      <p className="fj-try">Drag from a pin to another card to tie them together. Click a string to cut it.</p>
    </div>
  );
}
