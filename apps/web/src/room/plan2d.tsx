'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  type Plan, type Pt, type Sel, type Wall, type Opening, type Item,
  add, along, bounds, centroid, clampAt, dir, dist, fmtArea, fmtM, inside, moveVertex, mul, normal, polyArea,
  project, rayToWall, rectRoom, rotate, same, sub, uid, wallLen, wallQuad, WALL_H, WALL_T,
} from './model';
import { makeItem, shapeOf } from './catalog';
import { Symbol } from './symbols';

export type Tool = 'select' | 'wall' | 'room' | 'door' | 'window' | 'measure';
type View = { s: number; tx: number; ty: number };
type Drag =
  | { m: 'pan'; sx: number; sy: number; tx: number; ty: number; moved: boolean; click: Sel | 'none' }
  | { m: 'item'; id: string; off: Pt }
  | { m: 'rot'; id: string }
  | { m: 'size'; id: string }
  | { m: 'wall'; id: string; p0: Pt; base: Plan; a0: Pt; b0: Pt }
  | { m: 'vertex'; from: Pt; base: Plan }
  | { m: 'opening'; id: string }
  | { m: 'rect'; p0: Pt; p1: Pt }
  | { m: 'measure'; p0: Pt };
type Guide = { a: Pt; b: Pt };

const L = { vectorEffect: 'non-scaling-stroke' as const };
const GRID = 10;

export function Plan2D(props: {
  plan: Plan; set: (p: Plan) => void; checkpoint: () => void;
  sel: Sel; setSel: (s: Sel) => void; tool: Tool; setTool: (t: Tool) => void;
  snap: number; fitKey: number; showDims: boolean;
  onCursor?: (p: Pt | null) => void;
}) {
  const { plan, set, checkpoint, sel, setSel, tool, setTool, snap, fitKey, showDims } = props;
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>({ s: 1, tx: 0, ty: 0 });
  const [size, setSize] = useState({ w: 800, h: 600 });
  const drag = useRef<Drag | null>(null);
  const [rectPrev, setRectPrev] = useState<{ p0: Pt; p1: Pt } | null>(null);
  const [chain, setChain] = useState<Pt | null>(null);       // wall tool: the open end
  const [hover, setHover] = useState<Pt | null>(null);       // snapped cursor
  const [ghost, setGhost] = useState<{ wall: Wall; at: number } | null>(null);
  const [shift, setShift] = useState(false);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [measure, setMeasure] = useState<{ a: Pt; b: Pt } | null>(null);
  const planRef = useRef(plan); planRef.current = plan;
  const viewRef = useRef(view); viewRef.current = view;
  const autoFit = useRef(true);
  const fitRef = useRef<() => void>(() => {});

  // ---------- view ----------
  useLayoutEffect(() => {
    const el = svg.current!;
    // Until the user pans or zooms, keep the plan fitted as the pane settles or resizes.
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: r.width, h: r.height }); if (autoFit.current) fitRef.current(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useCallback(() => {
    const el = svg.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const b = bounds(planRef.current);
    const pad = 80, bw = Math.max(200, b.x1 - b.x0), bh = Math.max(200, b.y1 - b.y0);
    const s = Math.min((r.width - pad * 2) / bw, (r.height - pad * 2) / bh, 3);
    setView({ s, tx: r.width / 2 - ((b.x0 + b.x1) / 2) * s, ty: r.height / 2 - ((b.y0 + b.y1) / 2) * s });
  }, []);
  fitRef.current = fit;
  useLayoutEffect(() => { fit(); autoFit.current = true; }, [fitKey, fit]);

  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      autoFit.current = false;
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const v = viewRef.current;
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 0.5 && e.deltaMode === 0 && !Number.isInteger(e.deltaY)) {
        setView({ ...v, tx: v.tx - e.deltaX, ty: v.ty - e.deltaY });   // trackpad two-finger pan
        return;
      }
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      const s = Math.max(0.08, Math.min(8, v.s * k));
      setView({ s, tx: mx - ((mx - v.tx) / v.s) * s, ty: my - ((my - v.ty) / v.s) * s });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      setShift(e.shiftKey);
      if (e.key === 'Escape') { setChain(null); setRectPrev(null); drag.current = null; }
      if (e.key === 'Enter') setChain(null);
    };
    const ku = (e: KeyboardEvent) => setShift(e.shiftKey);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);
  useEffect(() => { if (tool !== 'measure') setMeasure(null); if (tool !== 'wall') setChain(null); if (tool !== 'door' && tool !== 'window') setGhost(null); }, [tool]);

  const toWorld = (cx: number, cy: number): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return { x: (cx - r.left - view.tx) / view.s, y: (cy - r.top - view.ty) / view.s };
  };

  // ---------- snapping ----------
  const vertices = () => [...plan.walls.flatMap((w) => [w.a, w.b]), ...plan.rooms.flatMap((r) => r.pts)];
  const snapPt = (p: Pt, from?: Pt | null, skip?: Pt): Pt => {
    const tol = 10 / view.s;
    let best: Pt | null = null, bd = tol;
    for (const v of vertices()) { if (skip && same(v, skip)) continue; const d = dist(v, p); if (d < bd) { bd = d; best = v; } }
    if (best) return { ...best };
    let q = p;
    if (from && !shift) {
      // Lock to 45° steps when close, so straight walls are easy.
      const d = sub(p, from), a = Math.atan2(d.y, d.x), step = Math.PI / 4, ra = Math.round(a / step) * step;
      if (Math.abs(a - ra) < 0.12) { const l = Math.hypot(d.x, d.y); q = add(from, { x: Math.cos(ra) * l, y: Math.sin(ra) * l }); }
    }
    if (snap) {
      if (from && !shift) {
        const d = sub(q, from), l = Math.round(Math.hypot(d.x, d.y) / snap) * snap, a = Math.atan2(d.y, d.x);
        return { x: from.x + Math.round(Math.cos(a) * l * 100) / 100, y: from.y + Math.round(Math.sin(a) * l * 100) / 100 };
      }
      return { x: Math.round(q.x / snap) * snap, y: Math.round(q.y / snap) * snap };
    }
    return { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 };
  };

  // Magnet: when an item is square to the plan, pull its edges flush to wall
  // faces and line them up with other items' edges. Returns guide lines.
  const magnet = (it: Item, q: Pt): { q: Pt; guides: Guide[] } => {
    const r = ((it.rot % 360) + 360) % 360;
    if (r % 90 > 0.5 && r % 90 < 89.5) return { q, guides: [] };
    const side = Math.round(r / 90) % 2 === 0;
    const hx = (side ? it.w : it.d) / 2, hy = (side ? it.d : it.w) / 2, tol = 9 / view.s;
    type Line = { v: number; lo: number; hi: number; wall: boolean };
    const xs: Line[] = [], ys: Line[] = [];
    for (const w of walls) {
      const d = dir(w), h = w.t / 2;
      if (Math.abs(d.x) < 0.01) { const lo = Math.min(w.a.y, w.b.y) - h, hi = Math.max(w.a.y, w.b.y) + h; xs.push({ v: w.a.x - h, lo, hi, wall: true }, { v: w.a.x + h, lo, hi, wall: true }); }
      if (Math.abs(d.y) < 0.01) { const lo = Math.min(w.a.x, w.b.x) - h, hi = Math.max(w.a.x, w.b.x) + h; ys.push({ v: w.a.y - h, lo, hi, wall: true }, { v: w.a.y + h, lo, hi, wall: true }); }
    }
    for (const o of plan.items) {
      if (o.id === it.id) continue;
      const ro = ((o.rot % 360) + 360) % 360; if (ro % 90 > 0.5 && ro % 90 < 89.5) continue;
      const so = Math.round(ro / 90) % 2 === 0, ox = (so ? o.w : o.d) / 2, oy = (so ? o.d : o.w) / 2;
      xs.push({ v: o.x - ox, lo: o.y - oy, hi: o.y + oy, wall: false }, { v: o.x + ox, lo: o.y - oy, hi: o.y + oy, wall: false });
      ys.push({ v: o.y - oy, lo: o.x - ox, hi: o.x + ox, wall: false }, { v: o.y + oy, lo: o.x - ox, hi: o.x + ox, wall: false });
    }
    const out = { ...q }, gs: Guide[] = [];
    const pick = (lines: Line[], c: number, half: number, oc: number, ohalf: number) => {
      let best: { delta: number; l: Line } | null = null;
      for (const l of lines) {
        if (l.wall && (oc + ohalf < l.lo || oc - ohalf > l.hi)) continue;   // wall not beside the item
        for (const e of [c - half, c + half]) { const dd = l.v - e; if (Math.abs(dd) < tol && (!best || Math.abs(dd) < Math.abs(best.delta))) best = { delta: dd, l }; }
      }
      return best;
    };
    const bx = pick(xs, q.x, hx, q.y, hy);
    if (bx) { out.x = q.x + bx.delta; if (!bx.l.wall) gs.push({ a: { x: bx.l.v, y: Math.min(bx.l.lo, q.y - hy) - 10 }, b: { x: bx.l.v, y: Math.max(bx.l.hi, q.y + hy) + 10 } }); }
    const by = pick(ys, q.y, hy, out.x, hx);
    if (by) { out.y = q.y + by.delta; if (!by.l.wall) gs.push({ a: { x: Math.min(by.l.lo, out.x - hx) - 10, y: by.l.v }, b: { x: Math.max(by.l.hi, out.x + hx) + 10, y: by.l.v } }); }
    return { q: { x: Math.round(out.x * 10) / 10, y: Math.round(out.y * 10) / 10 }, guides: gs };
  };

  const zoomBy = (k: number) => {
    autoFit.current = false;
    const s2 = Math.max(0.08, Math.min(8, view.s * k)), mx = size.w / 2, my = size.h / 2;
    setView({ s: s2, tx: mx - ((mx - view.tx) / view.s) * s2, ty: my - ((my - view.ty) / view.s) * s2 });
  };

  const nearestWall = (p: Pt) => {
    let best: { wall: Wall; at: number; d: number } | null = null;
    for (const w of plan.walls) { const pr = project(w, p); if (pr.d < Math.max(30, 18 / view.s) && (!best || pr.d < best.d)) best = { wall: w, at: pr.at, d: pr.d }; }
    return best;
  };

  // ---------- pointer ----------
  const target = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest('[data-k]') as HTMLElement | null;
    return el ? { k: el.dataset.k!, id: el.dataset.id ?? '', h: el.dataset.h ?? '' } : null;
  };

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2 && tool === 'wall') { setChain(null); return; }
    svg.current!.setPointerCapture(e.pointerId);
    const p = toWorld(e.clientX, e.clientY);
    const panDrag = (click: Sel | 'none'): Drag => ({ m: 'pan', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty, moved: false, click });
    if (e.button === 1 || e.button === 2 || e.altKey && e.button === 0 && tool === 'select') { drag.current = panDrag(sel ?? 'none'); return; }

    if (tool === 'wall') {
      const q = snapPt(p, chain);
      if (!chain) { setChain(q); return; }
      if (dist(q, chain) < 5) return;
      checkpoint();
      const wall: Wall = { id: uid(), a: chain, b: q, t: WALL_T, h: WALL_H };
      set({ ...plan, walls: [...plan.walls, wall] });
      // Clicking an existing corner closes the run.
      const hitsExisting = plan.walls.some((w) => same(w.a, q) || same(w.b, q));
      setChain(hitsExisting ? null : q);
      return;
    }
    if (tool === 'room') { const q = snapPt(p); drag.current = { m: 'rect', p0: q, p1: q }; setRectPrev({ p0: q, p1: q }); return; }
    if (tool === 'measure') { const q = snapPt(p); drag.current = { m: 'measure', p0: q }; setMeasure({ a: q, b: q }); return; }
    if (tool === 'door' || tool === 'window') {
      const nw = nearestWall(p);
      if (!nw) return;
      const door = tool === 'door';
      const w = door ? 90 : 120;
      if (wallLen(nw.wall) < w + 8) return;
      checkpoint();
      const o: Opening = { id: uid(), wall: nw.wall.id, kind: tool, at: clampAt(nw.wall, w, nw.at), w, h: door ? 210 : 130, sill: door ? 0 : 85, flip: false, hinge: false };
      set({ ...plan, openings: [...plan.openings, o] });
      setSel({ type: 'opening', id: o.id });
      if (!e.shiftKey) setTool('select');
      return;
    }

    // select tool
    const t = target(e);
    if (!t || t.k === 'room') { drag.current = panDrag(t ? { type: 'room', id: t.id } : 'none'); return; }
    if (t.k === 'item') {
      const it = plan.items.find((i) => i.id === t.id)!;
      setSel({ type: 'item', id: it.id });
      if (it.locked) { drag.current = panDrag({ type: 'item', id: it.id }); return; }
      checkpoint();
      drag.current = { m: 'item', id: it.id, off: sub(p, it) };
      return;
    }
    if (t.k === 'handle') {
      checkpoint();
      if (t.h === 'rot') drag.current = { m: 'rot', id: t.id };
      else if (t.h === 'size') drag.current = { m: 'size', id: t.id };
      else if (t.h === 'a' || t.h === 'b') {
        const w = plan.walls.find((x) => x.id === t.id)!;
        drag.current = { m: 'vertex', from: { ...(t.h === 'a' ? w.a : w.b) }, base: plan };
      }
      return;
    }
    if (t.k === 'wall') {
      const w = plan.walls.find((x) => x.id === t.id)!;
      checkpoint(); setSel({ type: 'wall', id: w.id });
      drag.current = { m: 'wall', id: w.id, p0: p, base: plan, a0: { ...w.a }, b0: { ...w.b } };
      return;
    }
    if (t.k === 'opening') { checkpoint(); setSel({ type: 'opening', id: t.id }); drag.current = { m: 'opening', id: t.id }; }
  };

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = toWorld(e.clientX, e.clientY);
    props.onCursor?.(p);
    if (tool === 'wall' || tool === 'room' || tool === 'measure') setHover(snapPt(p, tool === 'wall' ? chain : null));
    if ((tool === 'door' || tool === 'window') && !drag.current) {
      const nw = nearestWall(p);
      setGhost(nw ? { wall: nw.wall, at: clampAt(nw.wall, tool === 'door' ? 90 : 120, nw.at) } : null);
    }
    const d = drag.current; if (!d) return;
    switch (d.m) {
      case 'pan': {
        const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) { d.moved = true; autoFit.current = false; }
        setView({ ...view, tx: d.tx + dx, ty: d.ty + dy });
        break;
      }
      case 'item': {
        let q = sub(p, d.off);
        const it = plan.items.find((i) => i.id === d.id)!;
        if (snap && !e.shiftKey) q = { x: Math.round(q.x / snap) * snap, y: Math.round(q.y / snap) * snap };
        if (!e.altKey) { const mg = magnet(it, q); q = mg.q; setGuides(mg.guides); } else setGuides([]);
        set({ ...plan, items: plan.items.map((i) => (i.id === d.id ? { ...i, x: q.x, y: q.y } : i)) });
        break;
      }
      case 'rot': {
        const it = plan.items.find((i) => i.id === d.id)!;
        let r = (Math.atan2(p.y - it.y, p.x - it.x) * 180) / Math.PI + 90;
        r = e.shiftKey ? Math.round(r) : Math.round(r / 15) * 15;
        set({ ...plan, items: plan.items.map((i) => (i.id === d.id ? { ...i, rot: ((r % 360) + 360) % 360 } : i)) });
        break;
      }
      case 'size': {
        const it = plan.items.find((i) => i.id === d.id)!;
        const l = rotate(sub(p, it), -it.rot);
        const st = snap && !e.shiftKey ? snap : 1, r = (v: number) => Math.max(2, Math.round((Math.abs(v) * 2) / st) * st);
        set({ ...plan, items: plan.items.map((i) => (i.id === d.id ? { ...i, w: r(l.x), d: r(l.y) } : i)) });
        break;
      }
      case 'wall': {
        let delta = sub(p, d.p0);
        if (snap && !e.shiftKey) delta = { x: Math.round(delta.x / snap) * snap, y: Math.round(delta.y / snap) * snap };
        let np = moveVertex(d.base, d.a0, add(d.a0, delta));
        np = moveVertex(np, d.b0, add(d.b0, delta));
        set({ ...np, items: plan.items, openings: plan.openings });
        break;
      }
      case 'vertex': {
        const q = snapPt(p, null, d.from);
        set({ ...moveVertex(d.base, d.from, q), items: plan.items, openings: plan.openings });
        break;
      }
      case 'opening': {
        const o = plan.openings.find((x) => x.id === d.id)!;
        const w = plan.walls.find((x) => x.id === o.wall); if (!w) break;
        let at = project(w, p).at;
        if (snap && !e.shiftKey) at = Math.round(at / snap) * snap;
        set({ ...plan, openings: plan.openings.map((x) => (x.id === o.id ? { ...x, at: clampAt(w, x.w, at) } : x)) });
        break;
      }
      case 'rect': { d.p1 = snapPt(p); setRectPrev({ p0: d.p0, p1: d.p1 }); break; }
      case 'measure': { setMeasure({ a: d.p0, b: snapPt(p, d.p0) }); break; }
    }
  };

  const onUp = () => {
    const d = drag.current; drag.current = null;
    setGuides([]);
    if (!d) return;
    if (d.m === 'pan' && !d.moved) setSel(d.click === 'none' ? null : d.click);
    if (d.m === 'rect') {
      setRectPrev(null);
      if (Math.abs(d.p1.x - d.p0.x) < 40 || Math.abs(d.p1.y - d.p0.y) < 40) return;
      checkpoint();
      const { walls, room } = rectRoom(d.p0, d.p1, `Room ${plan.rooms.length + 1}`);
      // Drop walls that already exist (rooms drawn side by side share one).
      const fresh = walls.filter((w) => !plan.walls.some((o) => project(o, w.a).d < 1 && project(o, w.b).d < 1));
      set({ ...plan, walls: [...plan.walls, ...fresh], rooms: [...plan.rooms, room] });
      setSel({ type: 'room', id: room.id });
    }
  };

  const onDrop = (e: React.DragEvent) => {
    const kind = e.dataTransfer.getData('text/x-room-kind'); if (!kind) return;
    e.preventDefault();
    const p = toWorld(e.clientX, e.clientY);
    checkpoint();
    const it = makeItem(kind, Math.round(p.x / 5) * 5, Math.round(p.y / 5) * 5);
    set({ ...plan, items: [...plan.items, it] });
    setSel({ type: 'item', id: it.id }); setTool('select');
  };

  // ---------- drawing ----------
  const s = view.s, px = (n: number) => n / s;          // screen px -> cm
  const walls = plan.walls;
  const selItem = sel?.type === 'item' ? plan.items.find((i) => i.id === sel.id) : undefined;
  const selWall = sel?.type === 'wall' ? walls.find((w) => w.id === sel.id) : undefined;
  const gridMinor = s * GRID >= 6 ? GRID : s * 50 >= 6 ? 50 : 100;
  const gridMajor = gridMinor * (gridMinor === GRID ? 10 : gridMinor === 50 ? 2 : 10);

  const dimLine = (a: Pt, b: Pt, n: Pt, off: number, key: string, strong = false) => {
    const o = mul(n, off), p1 = add(a, o), p2 = add(b, o), m = mul(add(p1, p2), 0.5);
    const l = dist(a, b); if (l < 1) return null;
    let ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    if (ang > 90 || ang < -90) ang += 180;
    const tk = mul(n, px(4));
    return (
      <g key={key} className={strong ? 'rp-dim rp-dim-strong' : 'rp-dim'}>
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} {...L} />
        <line x1={p1.x - tk.x} y1={p1.y - tk.y} x2={p1.x + tk.x} y2={p1.y + tk.y} {...L} />
        <line x1={p2.x - tk.x} y1={p2.y - tk.y} x2={p2.x + tk.x} y2={p2.y + tk.y} {...L} />
        <g transform={`translate(${m.x} ${m.y}) rotate(${ang})`}>
          <rect x={px(-24)} y={px(-7)} width={px(48)} height={px(14)} rx={px(3)} className="rp-dim-bg" />
          <text y={px(3.5)} fontSize={px(10.5)} textAnchor="middle">{(l / 100).toFixed(2)}</text>
        </g>
      </g>
    );
  };

  // Dimension on the outside of the plan. Walls with rooms on both sides
  // (interior walls) only show theirs when selected, to keep the plan readable.
  const outward = (w: Wall) => {
    const n = normal(w), m = along(w, wallLen(w) / 2), off = w.t / 2 + 2;
    const inA = plan.rooms.some((r) => inside(add(m, mul(n, off)), r.pts)), inB = plan.rooms.some((r) => inside(add(m, mul(n, -off)), r.pts));
    if (inA && inB && selWall?.id !== w.id) return null;
    return inA ? mul(n, -1) : n;
  };

  const opening = (o: Opening, ghostMode = false) => {
    const w = walls.find((x) => x.id === o.wall); if (!w) return null;
    const c = along(w, o.at), d = dir(w), n = normal(w), ht = w.t / 2 + 0.6;
    const e1 = add(c, mul(d, -o.w / 2)), e2 = add(c, mul(d, o.w / 2));
    const quad = [add(e1, mul(n, ht)), add(e2, mul(n, ht)), add(e2, mul(n, -ht)), add(e1, mul(n, -ht))];
    const selected = sel?.type === 'opening' && sel.id === o.id;
    const cls = `rp-open${selected ? ' is-sel' : ''}${ghostMode ? ' is-ghost' : ''}`;
    const pts = quad.map((q) => `${q.x},${q.y}`).join(' ');
    if (o.kind === 'window') {
      const a1 = add(e1, mul(n, w.t / 6)), a2 = add(e2, mul(n, w.t / 6)), b1 = add(e1, mul(n, -w.t / 6)), b2 = add(e2, mul(n, -w.t / 6));
      return (
        <g key={o.id} className={cls} data-k="opening" data-id={o.id}>
          <polygon points={pts} className="rp-gap rp-gap-win" {...L} />
          <line x1={a1.x} y1={a1.y} x2={a2.x} y2={a2.y} {...L} /><line x1={b1.x} y1={b1.y} x2={b2.x} y2={b2.y} {...L} />
          <line x1={c.x + n.x * ht} y1={c.y + n.y * ht} x2={c.x - n.x * ht} y2={c.y - n.y * ht} {...L} />
        </g>
      );
    }
    const side = o.flip ? mul(n, -1) : n;
    const h = o.hinge ? e2 : e1, other = o.hinge ? e1 : e2;
    const hf = add(h, mul(side, w.t / 2)), of = add(other, mul(side, w.t / 2)), leaf = add(hf, mul(side, o.w));
    const a0 = Math.atan2(leaf.y - hf.y, leaf.x - hf.x), a1 = Math.atan2(of.y - hf.y, of.x - hf.x);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    return (
      <g key={o.id} className={cls} data-k="opening" data-id={o.id}>
        <polygon points={pts} className="rp-gap" {...L} />
        <line x1={hf.x} y1={hf.y} x2={leaf.x} y2={leaf.y} className="rp-leaf" {...L} />
        <path d={`M ${leaf.x} ${leaf.y} A ${o.w} ${o.w} 0 0 ${da > 0 ? 1 : 0} ${of.x} ${of.y}`} className="rp-swing" {...L} />
      </g>
    );
  };

  // Clearances from the selected item to the nearest wall on each side.
  const clearances = (it: Item) => {
    if (!walls.length) return null;
    const sides: [Pt, number][] = [[{ x: 0, y: -1 }, it.d / 2], [{ x: 0, y: 1 }, it.d / 2], [{ x: -1, y: 0 }, it.w / 2], [{ x: 1, y: 0 }, it.w / 2]];
    return sides.map(([v, half], i) => {
      const gv = rotate(v, it.rot), o = add(it, mul(gv, half));
      const t = rayToWall(o, gv, walls);
      if (!isFinite(t) || t > 600 || t < 1) return null;
      const e = add(o, mul(gv, t));
      return dimLine(o, e, { x: 0, y: 0 }, 0, `cl${i}`, true);
    });
  };

  const live = tool === 'wall' && chain && hover ? { a: chain, b: hover } : null;
  const rp = rectPrev;

  return (<>
    <svg
      ref={svg}
      className={`rp-canvas tool-${tool}`}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onPointerLeave={() => { props.onCursor?.(null); setHover(null); }}
      onDoubleClick={() => setChain(null)}
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-room-kind')) e.preventDefault(); }}
      onDrop={onDrop}
    >
      <defs>
        <pattern id="rp-g1" width={gridMinor * s} height={gridMinor * s} patternUnits="userSpaceOnUse" x={view.tx} y={view.ty}>
          <path d={`M ${gridMinor * s} 0 L 0 0 0 ${gridMinor * s}`} className="rp-grid1" />
        </pattern>
        <pattern id="rp-g2" width={gridMajor * s} height={gridMajor * s} patternUnits="userSpaceOnUse" x={view.tx} y={view.ty}>
          <path d={`M ${gridMajor * s} 0 L 0 0 0 ${gridMajor * s}`} className="rp-grid2" />
        </pattern>
      </defs>
      <rect width={size.w} height={size.h} fill="url(#rp-g1)" />
      <rect width={size.w} height={size.h} fill="url(#rp-g2)" />

      <g transform={`translate(${view.tx} ${view.ty}) scale(${s})`}>
        {plan.rooms.map((r) => (
          <polygon key={r.id} data-k="room" data-id={r.id} points={r.pts.map((p) => `${p.x},${p.y}`).join(' ')}
            className={`rp-floor${sel?.type === 'room' && sel.id === r.id ? ' is-sel' : ''}`} {...L} />
        ))}
        {[...plan.items].sort((a, b) => layer(a) - layer(b)).map((it) => (
          <g key={it.id} data-k="item" data-id={it.id} transform={`translate(${it.x} ${it.y}) rotate(${it.rot})`}
            className={`rp-item${selItem?.id === it.id ? ' is-sel' : ''}`}>
            <Symbol it={it} />
          </g>
        ))}
        {plan.rooms.map((r) => {
          const c = centroid(r.pts);
          return (
            <g key={'l' + r.id} className="rp-roomlabel" transform={`translate(${c.x} ${c.y})`}>
              <text fontSize={px(12)} textAnchor="middle" y={px(-2)}>{r.name}</text>
              <text fontSize={px(10.5)} textAnchor="middle" y={px(12)} className="rp-area">{fmtArea(polyArea(r.pts))}</text>
            </g>
          );
        })}
        <g className="rp-walls-o">{walls.map((w) => <polygon key={w.id} points={wallQuad(w, walls).map((p) => `${p.x},${p.y}`).join(' ')} {...L} />)}</g>
        <g className="rp-walls">{walls.map((w) => (
          <polygon key={w.id} data-k="wall" data-id={w.id} points={wallQuad(w, walls).map((p) => `${p.x},${p.y}`).join(' ')}
            className={selWall?.id === w.id ? 'is-sel' : ''} />
        ))}</g>
        {plan.openings.map((o) => opening(o))}
        {ghost && opening({ id: 'ghost', wall: ghost.wall.id, kind: tool === 'door' ? 'door' : 'window', at: ghost.at, w: tool === 'door' ? 90 : 120, h: 0, sill: 0, flip: false, hinge: false }, true)}

        {showDims && walls.map((w) => { const n = outward(w); return n && dimLine(w.a, w.b, n, w.t / 2 + px(22), 'd' + w.id); })}
        {selItem && clearances(selItem)}

        {selItem && (
          <g transform={`translate(${selItem.x} ${selItem.y}) rotate(${selItem.rot})`} className="rp-handles">
            <rect x={-selItem.w / 2 - px(3)} y={-selItem.d / 2 - px(3)} width={selItem.w + px(6)} height={selItem.d + px(6)} className="rp-selbox" {...L} />
            <line x1={0} y1={-selItem.d / 2 - px(3)} x2={0} y2={-selItem.d / 2 - px(20)} className="rp-selbox" {...L} />
            <circle data-k="handle" data-h="rot" data-id={selItem.id} cy={-selItem.d / 2 - px(24)} r={px(5)} className="rp-h rp-h-rot" {...L} />
            <rect data-k="handle" data-h="size" data-id={selItem.id} x={selItem.w / 2 + px(3) - px(4.5)} y={selItem.d / 2 + px(3) - px(4.5)} width={px(9)} height={px(9)} className="rp-h" {...L} />
          </g>
        )}
        {selWall && (['a', 'b'] as const).map((h) => (
          <circle key={h} data-k="handle" data-h={h} data-id={selWall.id} cx={selWall[h].x} cy={selWall[h].y} r={px(5.5)} className="rp-h" {...L} />
        ))}

        {live && (
          <g className="rp-live">
            <line x1={live.a.x} y1={live.a.y} x2={live.b.x} y2={live.b.y} strokeWidth={WALL_T} className="rp-live-wall" />
            {dimLine(live.a, live.b, (() => { const w = { id: '', a: live.a, b: live.b, t: WALL_T, h: 0 }; return normal(w); })(), WALL_T / 2 + px(22), 'live', true)}
          </g>
        )}
        {rp && (
          <g className="rp-live">
            <rect x={Math.min(rp.p0.x, rp.p1.x)} y={Math.min(rp.p0.y, rp.p1.y)} width={Math.abs(rp.p1.x - rp.p0.x)} height={Math.abs(rp.p1.y - rp.p0.y)} className="rp-live-rect" {...L} />
            {dimLine({ x: Math.min(rp.p0.x, rp.p1.x), y: Math.min(rp.p0.y, rp.p1.y) }, { x: Math.max(rp.p0.x, rp.p1.x), y: Math.min(rp.p0.y, rp.p1.y) }, { x: 0, y: -1 }, px(18), 'rw', true)}
            {dimLine({ x: Math.max(rp.p0.x, rp.p1.x), y: Math.min(rp.p0.y, rp.p1.y) }, { x: Math.max(rp.p0.x, rp.p1.x), y: Math.max(rp.p0.y, rp.p1.y) }, { x: 1, y: 0 }, px(18), 'rh', true)}
          </g>
        )}
        {guides.map((g, i) => <line key={'g' + i} x1={g.a.x} y1={g.a.y} x2={g.b.x} y2={g.b.y} className="rp-guide" {...L} />)}
        {measure && dist(measure.a, measure.b) > 1 && (
          <g className="rp-measure">
            {dimLine(measure.a, measure.b, { x: 0, y: 0 }, 0, 'meas', true)}
            <circle cx={measure.a.x} cy={measure.a.y} r={px(3)} {...L} /><circle cx={measure.b.x} cy={measure.b.y} r={px(3)} {...L} />
          </g>
        )}
        {(tool === 'wall' || tool === 'room' || tool === 'measure') && hover && <circle cx={hover.x} cy={hover.y} r={px(4)} className="rp-cursor" {...L} />}
      </g>
      {tool === 'wall' && <text x={12} y={size.h - 12} className="rp-hint">{chain ? 'Click to add the next corner. Double-click, Enter or Esc to finish. Shift for any angle.' : 'Click to start a wall.'}</text>}
      {tool === 'room' && <text x={12} y={size.h - 12} className="rp-hint">Drag to draw a room. Rooms drawn side by side share a wall.</text>}
      {tool === 'measure' && <text x={12} y={size.h - 12} className="rp-hint">Drag between two points to measure. Snaps to corners.</text>}
      {tool === 'select' && <text x={12} y={size.h - 12} className="rp-hint">Furniture lines up with walls and other pieces. Hold Alt to place freely, Shift to skip the snap step.</text>}
      {(tool === 'door' || tool === 'window') && <text x={12} y={size.h - 12} className="rp-hint">Click a wall to place the {tool}. Hold Shift to place several.</text>}
      <ScaleBar s={s} y={size.h} x={size.w} />
    </svg>
    <div className="rp-zoom">
      <button onClick={() => zoomBy(1 / 1.25)} title="Zoom out">−</button>
      <button onClick={() => setView({ s: 1, tx: size.w / 2 - ((size.w / 2 - view.tx) / view.s), ty: size.h / 2 - ((size.h / 2 - view.ty) / view.s) })} title="1 px = 1 cm" className="tech">{Math.round(view.s * 100)}%</button>
      <button onClick={() => zoomBy(1.25)} title="Zoom in">+</button>
    </div>
  </>);
}

// Rugs at the bottom, then by height above the floor, so a monitor on a desk draws on top.
const layer = (it: Item) => (shapeOf(it.kind) === 'rug' || shapeOf(it.kind) === 'roundrug' && it.kind !== 'drums' ? -1 : (it.z ?? 0) + 0.001 * it.h);

function ScaleBar({ s, x, y }: { s: number; x: number; y: number }) {
  const steps = [10, 20, 50, 100, 200, 500, 1000, 2000];
  const cm = steps.find((v) => v * s >= 70) ?? 2000;
  const w = cm * s;
  return (
    <g className="rp-scale" transform={`translate(${x - w - 16} ${y - 34})`}>
      <path d={`M0 -5 V0 H${w} V-5`} />
      <text x={w / 2} y={-8} textAnchor="middle">{cm >= 100 ? `${cm / 100} m` : `${cm} cm`}</text>
    </g>
  );
}

export { fmtM };
