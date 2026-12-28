'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// Fjord's start page can be drawn on, and so can this one. Colours and pens are
// the app's. A mouse draws right away; on touch you press Draw first, so the
// page still scrolls.
const INKS = [['#f4f1ea', 'White'], ['#e3c15f', 'Yellow'], ['#d98a5f', 'Orange'], ['#b5483a', 'Red'], ['#a9c3cf', 'Blue']] as const;
const PENS = [['Thin', 3], ['Thick', 9], ['Marker', 24]] as const;
type Point = [number, number];
interface Stroke { ink: string; wide: number; marker: boolean; pts: Point[] }

// A small sail boat, a sun and two gulls, so nobody has to guess what the pens are for.
const SKETCH: { ink: string; wide: number; pts: Point[] }[] = [
  { ink: '#f4f1ea', wide: 4, pts: [[-52, 30], [-40, 46], [-20, 53], [12, 54], [36, 48], [52, 28], [20, 32], [-16, 33], [-52, 30]] },
  { ink: '#f4f1ea', wide: 4, pts: [[0, 32], [1, 0], [0, -40], [2, -72]] },
  { ink: '#b5483a', wide: 4, pts: [[4, -70], [22, -44], [36, -14], [44, 16], [24, 20], [5, 19]] },
  { ink: '#f4f1ea', wide: 4, pts: [[-4, -58], [-18, -30], [-34, 6], [-18, 13], [-4, 14]] },
  { ink: '#a9c3cf', wide: 3, pts: [[-92, 62], [-76, 57], [-60, 64], [-44, 60], [-28, 67], [-8, 62], [12, 68], [32, 61], [52, 66], [74, 59], [96, 64]] },
  { ink: '#e3c15f', wide: 5, pts: [[96, -128], [112, -140], [130, -136], [138, -120], [130, -103], [112, -99], [98, -110], [97, -128]] },
  { ink: '#f4f1ea', wide: 3, pts: [[-90, -112], [-80, -120], [-71, -110], [-61, -121], [-50, -114]] },
  { ink: '#f4f1ea', wide: 3, pts: [[-44, -142], [-36, -148], [-29, -140], [-21, -148], [-13, -143]] },
];

export function Draw() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const live = useRef<Stroke | null>(null);
  const [ink, setInk] = useState<string>(INKS[1][0]);
  const [pen, setPen] = useState<number | 'rubber'>(1);
  const [on, setOn] = useState(false);
  const [count, setCount] = useState(0);

  const paint = useCallback(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const w = c.clientWidth, h = c.clientHeight, k = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineCap = g.lineJoin = 'round';
    for (const s of live.current ? [...strokes.current, live.current] : strokes.current) {
      const p = s.pts;
      if (!p.length) continue;
      g.strokeStyle = s.ink; g.lineWidth = s.wide; g.globalAlpha = s.marker ? .5 : 1;
      g.beginPath(); g.moveTo(...p[0]!);
      if (p.length === 1) g.lineTo(p[0]![0] + .1, p[0]![1]);
      for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i]![0], p[i]![1], (p[i]![0] + p[i + 1]![0]) / 2, (p[i]![1] + p[i + 1]![1]) / 2);
      if (p.length > 1) g.lineTo(...p[p.length - 1]!);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, []);

  useEffect(() => {
    const c = canvas.current!;
    const w = c.clientWidth, h = c.clientHeight, phone = w < 700;
    const size = phone ? .72 : Math.min(1.25, w / 1300), x = w * (phone ? .6 : .73), y = h * (phone ? .42 : .47);
    const plan: Stroke[] = SKETCH.map((s) => ({ ink: s.ink, wide: s.wide * size, marker: false, pts: s.pts.map(([a, b]) => [x + a * size, y + b * size]) }));
    let frame = 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { strokes.current = plan; setCount(plan.length); }
    else {
      // One stroke after another, as if someone was drawing it.
      const total = plan.reduce((n, s) => n + s.pts.length, 0), start = performance.now() + 900;
      const mine = plan.map((s) => ({ ...s, pts: [] as Point[] }));
      strokes.current = mine;
      const step = (now: number) => {
        let left = Math.max(0, Math.min(total, ((now - start) / 2600) * total));
        const whole = left >= total;
        plan.forEach((s, i) => {
          const n = Math.min(s.pts.length, left), full = Math.floor(n), part = n - full;
          const pts = s.pts.slice(0, full), a = s.pts[full - 1], b = s.pts[full];
          if (a && b && part) pts.push([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]);
          mine[i]!.pts = pts; left -= n;
        });
        paint();
        if (!whole) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      setCount(plan.length);
    }
    paint();
    const size0 = { w, h };
    const see = new ResizeObserver(() => {
      const nw = c.clientWidth, nh = c.clientHeight;
      if (nw === size0.w && nh === size0.h) return;
      // Keep every drawing where it was over the picture.
      const move = (s: Stroke) => { s.pts = s.pts.map(([a, b]) => [a + (nw - size0.w) / 2, b + (nh - size0.h) / 2]); };
      cancelAnimationFrame(frame);
      strokes.current.forEach(move);
      size0.w = nw; size0.h = nh;
      paint();
    });
    see.observe(c);
    return () => { cancelAnimationFrame(frame); see.disconnect(); };
  }, [paint]);

  const at = (e: { clientX: number; clientY: number }): Point => { const r = canvas.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const rub = ([x, y]: Point) => {
    const keep = strokes.current.filter((s) => !s.pts.some(([a, b]) => Math.hypot(a - x, b - y) < 16 + s.wide / 2));
    if (keep.length !== strokes.current.length) { strokes.current = keep; setCount(keep.length); paint(); }
  };
  const down = (e: React.PointerEvent) => {
    if (e.button || (e.pointerType === 'touch' && !on)) return;
    e.preventDefault();
    canvas.current!.setPointerCapture(e.pointerId);
    if (pen === 'rubber') { live.current = { ink: '', wide: 0, marker: false, pts: [] }; rub(at(e)); return; }
    live.current = { ink, wide: PENS[pen]![1], marker: pen === 2, pts: [at(e)] };
    paint();
  };
  const move = (e: React.PointerEvent) => {
    if (!live.current) return;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const m of all.length ? all : [e.nativeEvent]) if (pen === 'rubber') rub(at(m)); else live.current.pts.push(at(m));
    if (pen !== 'rubber') paint();
  };
  const up = () => {
    const s = live.current;
    live.current = null;
    if (s?.pts.length) { strokes.current.push(s); setCount(strokes.current.length); }
    paint();
  };

  return (
    <>
      <canvas ref={canvas} className="fj-paper" data-on={on || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="A landscape you can draw on" role="img" />
      <div className="fj-tray" role="toolbar" aria-label="Drawing">
        <button type="button" className="fj-tray-on" aria-pressed={on} onClick={() => setOn(!on)}>{on ? 'Done' : 'Draw'}</button>
        <div className="fj-tray-more" data-on={on || undefined}>
          {PENS.map(([name], i) => <button key={name} type="button" aria-pressed={pen === i} onClick={() => setPen(i)}>{name}</button>)}
          <button type="button" aria-pressed={pen === 'rubber'} onClick={() => setPen('rubber')}>Eraser</button>
          <span className="fj-inks">
            {INKS.map(([hex, name]) => <button key={hex} type="button" aria-label={name} aria-pressed={ink === hex} style={{ background: hex }} onClick={() => { setInk(hex); if (pen === 'rubber') setPen(1); }} />)}
          </span>
          <button type="button" disabled={!count} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); paint(); }}>Undo</button>
        </div>
      </div>
    </>
  );
}
